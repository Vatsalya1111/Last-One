import { create } from 'zustand';
import { INJURIES, type Injury } from '../game/engine/consequences';
import type { Effects } from '../game/engine/types';
import type { Grade } from '../game/report';
import { ITEMS, QUICK_SLOTS, syncQuickSlots, type ItemId, type QuickSlots } from '../features/inventory/items';
import { QUESTS } from '../features/quests/quests';
import { ACHIEVEMENTS } from '../features/achievements/achievements';
import { CHAPTER_MAP, type ChapterId } from '../features/story/chapters';
import { pNow, tNow } from '../locales/i18n';
import { toast } from './uiStore';
import { sfx } from '../services/audio';

export interface Character {
  name: string;
  gender: 'male' | 'female' | 'other';
  face: number;
  hair: number;
  skin: number;
  outfit: number;
  voice: 'calm' | 'synthetic' | 'off';
}

export interface ChatMessage {
  role: 'user' | 'orion';
  content: string;
  ts: number;
}

export interface DecisionRecord {
  scenario: string;
  decisionId: string;
  optionId: string;
  quality: 'good' | 'risky' | 'bad';
}

export interface ProgressState {
  started: boolean;
  chapter: ChapterId;
  health: number;
  energy: number;
  hydration: number;
  /** 100 is well fed. */
  food: number;
  /** Untreated injuries. They stay between missions. */
  injuries: Injury[];
  xp: number;
  credits: number;
  score: number;
  inventory: Partial<Record<ItemId, number>>;
  /** The five always-visible slots (keys 1-5). */
  quickSlots: QuickSlots;
  flags: string[];
  discoveries: string[];
  decisions: DecisionRecord[];
  completed: Record<string, { score: number; at: number; rating?: number; grade?: Grade }>;
  questsDone: string[];
  achievements: string[];
  /** Hidden ORION relationship values (0..100). */
  trust: number;
  suspicion: number;
  ending?: 'trust' | 'destroy' | 'reprogram';
  counters: Record<string, number>;
  chat: ChatMessage[];
  updatedAt: number;
}

export const defaultCharacter: Character = {
  name: '',
  gender: 'female',
  face: 0,
  hair: 1,
  skin: 2,
  outfit: 0,
  voice: 'calm',
};

export function freshProgress(): ProgressState {
  return {
    started: false,
    chapter: 'prologue',
    health: 100,
    energy: 100,
    hydration: 100,
    food: 100,
    injuries: [],
    xp: 0,
    credits: 50,
    score: 0,
    inventory: { field_manual: 1 },
    quickSlots: Array(QUICK_SLOTS).fill(null),
    flags: [],
    discoveries: [],
    decisions: [],
    completed: {},
    questsDone: [],
    achievements: [],
    trust: 60,
    suspicion: 0,
    counters: { good_decisions: 0, items_collected: 0, verified: 0, questions: 0, deaths: 0, comm_parts: 0 },
    chat: [],
    updatedAt: Date.now(),
  };
}

export function levelFor(xp: number) {
  let n = 1;
  while (100 * (n + 1) * n <= xp) n++;
  return n;
}
export function xpForLevel(n: number) {
  return 100 * n * (n - 1);
}

const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

interface GameState {
  character: Character;
  hasCharacter: boolean;
  progress: ProgressState;
  setCharacter: (c: Character) => void;
  newGame: () => void;
  setChapter: (c: ChapterId) => void;
  applyEffects: (e: Effects, opts?: { silent?: boolean }) => void;
  useItem: (id: ItemId) => boolean;
  /** Put an item in a quick slot (swapping if it already has one), or clear the slot with null. */
  setQuickSlot: (slot: number, id: ItemId | null) => void;
  buyItem: (id: ItemId) => boolean;
  recordDecision: (d: DecisionRecord) => void;
  completeScenario: (id: string, score: number, report?: { rating: number; grade: Grade }) => void;
  setEnding: (e: 'trust' | 'destroy' | 'reprogram') => void;
  bump: (counter: string, n?: number) => void;
  addChat: (m: ChatMessage) => void;
  clearChat: () => void;
  restore: (p: ProgressState) => void;
  load: (character: Character | null, progress: ProgressState | null) => void;
  resetAll: () => void;
  evaluate: () => void;
}

export const useGame = create<GameState>((set, get) => {
  const patch = (fn: (p: ProgressState) => Partial<ProgressState>) => {
    const p = get().progress;
    set({ progress: { ...p, ...fn(p), updatedAt: Date.now() } });
  };

  return {
    character: defaultCharacter,
    hasCharacter: false,
    progress: freshProgress(),

    setCharacter: (character) => set({ character, hasCharacter: true }),

    newGame: () => {
      const old = get().progress;
      // Keep achievements across playthroughs; everything else restarts.
      set({ progress: { ...freshProgress(), achievements: old.achievements, started: true } });
    },

    setChapter: (chapter) => patch(() => ({ chapter, started: true })),

    applyEffects: (e, opts = {}) => {
      const p = get().progress;
      const inv = { ...p.inventory };
      const flags = new Set(p.flags);
      const counters = { ...p.counters };
      const discoveries = [...p.discoveries];
      const msgs: { text: string; tone: 'good' | 'bad' | 'xp' | 'info' }[] = [];

      for (const id of e.items ?? []) {
        inv[id] = (inv[id] ?? 0) + 1;
        counters.items_collected = (counters.items_collected ?? 0) + 1;
        if (id === 'comm_part') counters.comm_parts = (counters.comm_parts ?? 0) + 1;
        if (id === 'medkit') flags.add('found_medkit');
        if (id === 'ration') flags.add('found_ration');
        if (id === 'water') flags.add('found_water');
        msgs.push({ text: tNow('game.found', { item: pNow(ITEMS[id].name) }), tone: 'good' });
      }
      for (const id of e.removeItems ?? []) {
        if (inv[id]) inv[id] = inv[id]! - 1;
        if (!inv[id]) delete inv[id];
      }
      for (const f of e.flags ?? []) flags.add(f);
      for (const f of e.clearFlags ?? []) flags.delete(f);
      if (e.discover && !discoveries.includes(e.discover)) {
        discoveries.push(e.discover);
        msgs.push({ text: tNow('game.discovery'), tone: 'info' });
      }

      const health = clamp(p.health + (e.health ?? 0));
      const energy = clamp(p.energy + (e.energy ?? 0));
      const hydration = clamp(p.hydration + (e.hydration ?? 0));
      const food = clamp(p.food + (e.food ?? 0));
      const injuries = e.heal ? [] : [...p.injuries];
      for (const id of e.injuries ?? []) {
        if (injuries.some((i) => i.id === id)) continue;
        injuries.push({ id, from: p.chapter });
        msgs.push({ text: `${pNow(INJURIES[id].name)}. ${pNow(INJURIES[id].effect)}`, tone: 'bad' });
      }
      const oldLevel = levelFor(p.xp);
      const xp = p.xp + Math.max(0, e.xp ?? 0);
      const credits = Math.max(0, p.credits + (e.credits ?? 0));

      if (e.xp) msgs.push({ text: `+${e.xp} XP`, tone: 'xp' });
      if (e.credits && e.credits > 0) msgs.push({ text: `+${e.credits} ${tNow('dash.credits')}`, tone: 'xp' });
      if (e.health && e.health < 0) sfx('damage');
      if (e.items?.length) sfx('pickup');

      set({
        progress: {
          ...p,
          inventory: inv,
          quickSlots: syncQuickSlots(p.quickSlots, inv, e.items),
          flags: [...flags],
          counters,
          discoveries,
          health,
          energy,
          hydration,
          food,
          injuries,
          xp,
          credits,
          score: p.score + (e.score ?? 0),
          trust: clamp(p.trust + (e.trust ?? 0)),
          suspicion: clamp(p.suspicion + (e.suspicion ?? 0)),
          updatedAt: Date.now(),
        },
      });
      if (!opts.silent) msgs.forEach((m) => toast(m.text, m.tone));
      if (levelFor(xp) > oldLevel) {
        toast(`${tNow('dash.level')} ${levelFor(xp)}!`, 'ach');
        sfx('levelup');
      }
      get().evaluate();
    },

    useItem: (id) => {
      const p = get().progress;
      const def = ITEMS[id];
      if (!def.use || !p.inventory[id]) return false;
      // Refuse only when nothing the item restores is needed.
      const stats = (['health', 'energy', 'hydration', 'food'] as const).filter((k) => def.use![k]);
      if (stats.every((k) => p[k] >= 100) && !(def.use.heal && p.injuries.length)) {
        toast(tNow('inv.full', { stat: stats.map((k) => tNow(`dash.${k}`)).join(' / ') }), 'info');
        return false;
      }
      get().applyEffects({ ...def.use, removeItems: [id] }, { silent: true });
      get().bump(`used_${id}`);
      toast(tNow('inv.used', { item: pNow(def.name) }), 'good');
      sfx('heal');
      return true;
    },

    setQuickSlot: (slot, id) =>
      patch((p) => {
        if (slot < 0 || slot >= QUICK_SLOTS) return {};
        const slots = [...p.quickSlots];
        if (id) {
          if (!ITEMS[id].quick || !p.inventory[id]) return {};
          const from = slots.indexOf(id);
          if (from >= 0) slots[from] = slots[slot];
        }
        slots[slot] = id;
        return { quickSlots: slots };
      }),

    buyItem: (id) => {
      const def = ITEMS[id];
      const p = get().progress;
      if (!def.price || p.credits < def.price) {
        toast(tNow('store.poor'), 'bad');
        return false;
      }
      get().applyEffects({ credits: -def.price, items: [id] }, { silent: true });
      toast(tNow('store.bought', { item: pNow(def.name) }), 'good');
      return true;
    },

    recordDecision: (d) =>
      patch((p) => ({
        decisions: [...p.decisions, d].slice(-80),
        counters: { ...p.counters, good_decisions: p.counters.good_decisions + (d.quality === 'good' ? 1 : 0) },
      })),

    completeScenario: (id, score, report) => {
      patch((p) => ({
        completed: { ...p.completed, [id]: { score: Math.max(score, p.completed[id]?.score ?? 0), at: Date.now(), ...(report && report.rating >= (p.completed[id]?.rating ?? 0) ? report : { rating: p.completed[id]?.rating, grade: p.completed[id]?.grade }) } },
        score: p.score + score,
      }));
      get().evaluate();
    },

    setEnding: (ending) => {
      patch(() => ({ ending, chapter: 'complete' }));
      get().evaluate();
    },

    bump: (counter, n = 1) => patch((p) => ({ counters: { ...p.counters, [counter]: (p.counters[counter] ?? 0) + n } })),

    addChat: (m) => patch((p) => ({ chat: [...p.chat, m].slice(-60) })),
    clearChat: () => patch(() => ({ chat: [] })),

    restore: (progress) => set({ progress: { ...progress, updatedAt: Date.now() } }),

    load: (character, progress) =>
      set({
        character: character && character.name ? { ...defaultCharacter, ...character } : defaultCharacter,
        hasCharacter: !!character?.name,
        progress: progress
          ? {
              ...freshProgress(),
              ...progress,
              counters: { ...freshProgress().counters, ...progress.counters },
              // Saves from before quick slots existed: fill them from the pack.
              quickSlots: syncQuickSlots(progress.quickSlots, progress.inventory, progress.quickSlots ? [] : (Object.keys(progress.inventory) as ItemId[])),
            }
          : freshProgress(),
      }),

    resetAll: () => set({ progress: freshProgress() }),

    /** Auto-complete quests and unlock achievements whose conditions now hold. */
    evaluate: () => {
      let changed = true;
      let guard = 0;
      while (changed && guard++ < 5) {
        changed = false;
        const p = get().progress;
        for (const q of QUESTS) {
          if (!p.questsDone.includes(q.id) && q.progress(p) >= q.goal) {
            changed = true;
            patch((s) => ({ questsDone: [...s.questsDone, q.id] }));
            toast(`${q.code} ✓ ${pNow(q.title)}`, 'ach');
            sfx('success');
            const items = q.reward.item ? [q.reward.item as ItemId] : [];
            if (q.id === 'q_comms') get().applyEffects({ removeItems: ['comm_part', 'comm_part'] }, { silent: true });
            get().applyEffects({ xp: q.reward.xp, credits: q.reward.credits, items }, { silent: true });
            break;
          }
        }
        const p2 = get().progress;
        for (const a of ACHIEVEMENTS) {
          if (!p2.achievements.includes(a.id) && a.check(p2)) {
            changed = true;
            patch((s) => ({ achievements: [...s.achievements, a.id], xp: s.xp + a.xp }));
            toast(`${tNow('ach.unlocked')}: ${pNow(a.title)}`, 'ach');
            sfx('achievement');
          }
        }
      }
    },
  };
});

export const currentMission = (p: ProgressState) => CHAPTER_MAP[p.chapter];
