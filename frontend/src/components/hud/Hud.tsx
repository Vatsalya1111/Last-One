/** In-game HUD. Reads runtime and player state; the world stays visible in the middle. */
import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Droplet, Heart, Lock, Mouse as MouseIcon, Pause, Volume2, VolumeX, Wind, Zap, Utensils } from 'lucide-react';
import { useWorld } from '../../game/world3d/state';
import { INJURIES } from '../../game/engine/consequences';
import type { DisasterEngine } from '../../game/engine/DisasterEngine';
import { useRuntime } from '../../game/engine/runtimeStore';
import { CARRY_CAPACITY, ITEMS, carryWeight } from '../../features/inventory/items';
import { CHAPTER_MAP } from '../../features/story/chapters';
import { useGame } from '../../store/gameStore';
import { useSettings } from '../../store/settingsStore';
import { useT } from '../../locales/i18n';
import type { DictKey } from '../../locales/en';
import { voiceSupported } from '../../services/voice';
import { Avatar, ItemIcon } from '../ui';
import { Compass, Minimap } from './Navigation';
import QuickBar from './QuickBar';

interface Props {
  engine: DisasterEngine;
  onChat: () => void;
  onPause: () => void;
  onInventory: () => void;
  onMap: () => void;
}

// ------------------------------------------------------------------ top left
function MissionPanel({ engine }: { engine: DisasterEngine }) {
  const { t, p } = useT();
  const objective = useRuntime((s) => s.objective);
  const { done, total } = useRuntime((s) => s.explored);
  const { cfg } = engine;
  return (
    <section className="on-world w-[52vw] border-l-2 md:w-60 lg:w-76 border-accent pl-3">
      <p className="font-display text-sm font-semibold text-bone/70">{CHAPTER_MAP[cfg.chapter].code}</p>
      <h2 className="font-display text-xl leading-tight font-semibold text-bone">{p(cfg.mission)}</h2>
      <p className="mt-1 text-[0.95rem] leading-snug text-bone/90">{p(objective ?? cfg.objective)}</p>
      {total > 0 && (
        <div className="mt-2 flex items-center gap-2 text-sm text-bone/75">
          <span className="h-[3px] w-24 bg-white/25">
            <span className="block h-full bg-accent transition-[width]" style={{ width: `${(done / total) * 100}%` }} />
          </span>
          {t('hud.explored')} {done}/{total}
        </div>
      )}
    </section>
  );
}

// ----------------------------------------------------------------- top right
function Danger() {
  const { t } = useT();
  const { scenario, hazard, hazardActive, stability, shaking, inHazard, inCover, elapsed } = useRuntime();
  const kind = scenario!.hazard.kind;
  const quake = kind === 'quake';
  const level = quake ? stability : hazard;
  const severe = quake ? stability < 40 : hazard > 70;

  let status: [DictKey, string] = ['hud.status.safe', 'text-ok'];
  if (inHazard) status = ['hud.status.danger', 'text-blood'];
  else if (shaking) status = inCover ? ['hud.status.cover', 'text-ok'] : ['hud.status.shaking', 'text-danger'];
  else if (severe && hazardActive) status = ['hud.status.critical', 'text-danger'];
  else if (hazardActive) status = ['hud.status.rising', 'text-accent'];

  const label: DictKey | null = kind === 'flood' ? 'hud.flood' : kind === 'landslide' ? 'hud.landslide' : quake ? 'game.stability' : null;
  return (
    <div className="hud-panel w-28 px-2 py-1.5 md:w-40" role="status">
      <div className="flex items-baseline justify-between gap-2 font-display">
        <span className={`text-base leading-tight font-semibold ${status[1]}`}>{t(status[0])}</span>
        <span className="text-sm text-bone/70 tabular-nums">
          {Math.floor(elapsed / 60)}:{String(Math.floor(elapsed % 60)).padStart(2, '0')}
        </span>
      </div>
      {label && (
        <>
          <div className="mt-1 h-1.5 bg-black/60">
            <div className={`h-full transition-[width] duration-200 ${severe ? 'bg-danger' : 'bg-bone/70'}`} style={{ width: `${level}%` }} />
          </div>
          <p className="mt-0.5 flex justify-between text-xs text-bone/70">
            <span>{t(label)}</span>
            <span className="tabular-nums">{Math.round(level)}%</span>
          </p>
        </>
      )}
    </div>
  );
}

function OrionWidget({ onChat }: { onChat: () => void }) {
  const { t } = useT();
  const subtitle = useRuntime((s) => s.subtitle);
  const aiVoice = useSettings((s) => s.aiVoice);
  const set = useSettings((s) => s.set);
  const voice = useGame((s) => s.character.voice);
  const tone = subtitle?.tone === 'warn' ? 'bg-danger' : subtitle?.tone === 'cold' ? 'bg-blood' : 'bg-cyan';
  return (
    <div className="hud-panel flex w-28 items-center md:w-40">
      <button onClick={onChat} className="flex min-w-0 flex-1 items-center gap-2.5 px-2 py-1.5 text-left" aria-label={t('ai.title')}>
        <span className="relative h-3.5 w-3.5 shrink-0">
          {subtitle && <span className={`orb-ring absolute inset-0 rounded-full ${tone}`} />}
          <span className={`absolute inset-0 rounded-full ${tone}`} />
        </span>
        <span className="min-w-0 leading-tight">
          <span className="block font-display text-base font-semibold text-cyan">ORION</span>
          <span className="block truncate text-xs text-bone/70">{t(subtitle ? 'hud.orion.speaking' : 'hud.orion.idle')}</span>
        </span>
        <span className="key ml-auto !hidden md:!inline-grid">Tab</span>
      </button>
      {voiceSupported() && voice !== 'off' && (
        <button
          className="self-stretch border-l border-white/10 px-2 text-bone/80 hover:text-bone"
          onClick={() => set({ aiVoice: !aiVoice })}
          aria-pressed={aiVoice}
          aria-label={t(aiVoice ? 'hud.voiceOff' : 'hud.voiceOn')}
          title={t(aiVoice ? 'hud.voiceOff' : 'hud.voiceOn')}
        >
          {aiVoice ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>
      )}
    </div>
  );
}

// --------------------------------------------------------------- bottom left
function Meter({ icon, label, value, color, low, small }: { icon: ReactNode; label: string; value: number; color: string; low: boolean; small?: boolean }) {
  return (
    <div className="flex items-center gap-1.5" role="meter" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} title={label}>
      <span className={low ? 'animate-pulse text-blood' : 'text-bone/80'}>{icon}</span>
      <span className="h-1.5 flex-1 bg-black/60">
        <span className="block h-full transition-[width] duration-200" style={{ width: `${value}%`, background: low ? 'var(--color-blood)' : color }} />
      </span>
      {!small && <span className="w-6 text-right font-display text-sm text-bone/80 tabular-nums">{Math.round(value)}</span>}
    </div>
  );
}

function Vitals() {
  const { t } = useT();
  const character = useGame((s) => s.character);
  const { p } = useT();
  const { health, energy, hydration, food, injuries, inventory } = useGame((s) => s.progress);
  const stamina = useRuntime((s) => s.stamina);
  const exhausted = useRuntime((s) => s.exhausted);
  const tags: DictKey[] = [];
  if (carryWeight(inventory) > CARRY_CAPACITY) tags.push('hud.tag.overweight');
  if (exhausted) tags.push('hud.tag.exhausted');
  if (hydration < 20) tags.push('hud.tag.thirsty');
  if (food < 20) tags.push('hud.tag.hungry');
  if (energy < 15) tags.push('hud.tag.weak');
  return (
    <section>
      <div className="mb-1 flex max-w-56 flex-wrap gap-1 lg:max-w-64">
        {injuries.map((i) => (
          <span key={i.id} className="border-l-2 border-blood bg-black/75 px-1.5 text-sm text-bone" title={p(i.worse ? INJURIES[i.id].worse : INJURIES[i.id].effect)}>
            {p(INJURIES[i.id].name)}
          </span>
        ))}
        {tags.map((k) => (
          <span key={k} className="bg-blood/80 px-1.5 font-display text-sm font-semibold text-white">
            {t(k)}
          </span>
        ))}
      </div>
      <div className="hud-panel flex w-40 items-stretch sm:w-60 lg:w-68">
        <div className="hidden shrink-0 items-center bg-black/40 sm:flex">
          <Avatar {...character} size={64} />
        </div>
        <div className="min-w-0 flex-1 space-y-1 px-2.5 py-2">
          <p className="truncate font-display text-base leading-none font-semibold text-bone">{character.name}</p>
          <div className="flex items-center gap-1.5" role="meter" aria-label={t('dash.health')} aria-valuenow={Math.round(health)} aria-valuemin={0} aria-valuemax={100} title={t('dash.health')}>
            <Heart size={13} className={health < 30 ? 'animate-pulse text-blood' : 'text-bone/80'} />
            <span className="h-3 flex-1 bg-black/60">
              <span className={`block h-full transition-[width] duration-200 ${health < 30 ? 'bg-blood' : 'bg-bone'}`} style={{ width: `${health}%` }} />
            </span>
            <span className="w-6 text-right font-display text-sm font-semibold text-bone tabular-nums">{Math.round(health)}</span>
          </div>
          <Meter icon={<Wind size={13} />} label={t('hud.stamina')} value={stamina} color="var(--color-accent)" low={exhausted} />
          <div className="grid gap-x-2 gap-y-1 sm:grid-cols-3">
            <Meter icon={<Droplet size={13} />} label={t('dash.hydration')} value={hydration} color="#6ba9c9" small low={hydration < 20} />
            <Meter icon={<Utensils size={13} />} label={t('dash.food')} value={food} color="#c9a26b" small low={food < 20} />
            <Meter icon={<Zap size={13} />} label={t('dash.energy')} value={energy} color="#b7b08a" small low={energy < 15} />
          </div>
        </div>
      </div>
    </section>
  );
}

// -------------------------------------------------------------- bottom right
const HINTS: [string, DictKey][] = [
  ['Shift', 'hud.sprint'],
  ['I', 'inv.title'],
  ['M', 'hud.map'],
  ['Esc', 'game.pause'],
];

function Prompt({ engine }: { engine: DisasterEngine }) {
  const { t, p } = useT();
  const prompt = useRuntime((s) => s.prompt);
  const captured = useWorld((s) => s.captured);
  const hiding = useWorld((s) => s.under !== null);
  const holding = useRuntime((s) => s.shaking);
  if (hiding && !holding)
    return (
      <p className="hud-panel flex items-center gap-3 px-3 py-2 text-bone">
        <span className="key !h-7 !min-w-7 !text-base">E</span> {t('hud.comeOut')}
      </p>
    );
  const obj = prompt && engine.cfg.objects.find((o) => o.id === prompt.id);
  if (prompt && obj) {
    return (
      <button
        onClick={() => engine.interact(obj)}
        className={`hud-panel pointer-events-auto flex max-w-44 items-center gap-3 px-3 py-2 text-left sm:max-w-64 ${prompt.locked ? '' : '!border-accent'}`}
      >
        <span className="flex items-center gap-1.5">
          <span className="key !h-7 !min-w-7 !text-base">E</span>
          {captured && <MouseIcon size={18} className="text-bone/80" aria-label={t('hud.orClick')} />}
        </span>
        <span className="leading-tight">
          <span className={`flex items-center gap-1 text-sm ${prompt.locked ? 'text-bone/70' : 'text-accent'}`}>
            {prompt.locked && <Lock size={12} />}
            {prompt.locked ? t('game.locked') : t(`hud.act.${prompt.kind}`)}
          </span>
          <span className="block font-display text-lg leading-tight font-semibold text-bone">{p(prompt.label)}</span>
        </span>
      </button>
    );
  }
  return (
    <ul className="on-world hidden space-y-1 text-right text-sm text-bone/75 lg:block">
      {HINTS.map(([k, label]) => (
        <li key={k}>
          {t(label)} <span className="key ml-1">{k}</span>
        </li>
      ))}
    </ul>
  );
}

/** What was just picked up, what it is good for, and where it went. */
function Picked() {
  const { t, p } = useT();
  const picked = useRuntime((s) => s.picked);
  const slots = useGame((s) => s.progress.quickSlots);
  useEffect(() => {
    if (!picked) return;
    const id = setTimeout(() => useRuntime.getState().picked === picked && useRuntime.getState().set({ picked: null }), 4200);
    return () => clearTimeout(id);
  }, [picked]);
  const id = picked?.items[0];
  const slot = id ? slots.indexOf(id) : -1;
  return (
    <AnimatePresence>
      {picked && id && (
        <motion.div key={picked.at} role="status" className="hud-panel absolute top-[58%] left-1/2 flex w-max max-w-[88vw] items-center gap-4 border-l-2 !border-l-accent px-4 py-3" initial={{ opacity: 0, x: '-50%', y: 14 }} animate={{ opacity: 1, x: '-50%', y: 0 }} exit={{ opacity: 0, x: '-50%' }} transition={{ duration: 0.25 }}>
          <ItemIcon name={ITEMS[id].icon} color={ITEMS[id].color} size={34} />
          <div className="leading-tight">
            <p className="font-display text-2xl leading-none font-semibold text-bone">
              {t('hud.got')}: {p(ITEMS[id].name)}
              {picked.items.length > 1 && ` ×${picked.items.length}`}
            </p>
            <p className="mt-1.5 max-w-md text-bone/75">{p(ITEMS[id].desc)}</p>
            <p className="mt-0.5 text-accent">{slot >= 0 ? t('hud.gotSlot', { n: slot + 1 }) : t('hud.gotBag')}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Chapter card shown for a few seconds when a mission starts. */
function MissionCard({ engine }: { engine: DisasterEngine }) {
  const { p } = useT();
  const [show, setShow] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setShow(false), 3800);
    return () => clearTimeout(id);
  }, []);
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="on-world absolute inset-x-0 top-[30%] text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }}>
          <p className="font-display text-xl text-bone/80">{CHAPTER_MAP[engine.cfg.chapter].code}</p>
          <p className="font-display text-5xl font-bold text-bone md:text-7xl">{p(engine.cfg.title)}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function Hud({ engine, onChat, onPause, onInventory, onMap }: Props) {
  const { t, p } = useT();
  const warning = useRuntime((s) => s.warning);
  const subtitle = useRuntime((s) => s.subtitle);
  const inHazard = useRuntime((s) => s.inHazard);
  const health = useGame((s) => s.progress.health);
  const subtitlesOn = useSettings((s) => s.subtitles);
  // Decisions and the report need the whole screen.
  const quiet = useRuntime((s) => s.modal?.type === 'decision' || s.modal?.type === 'outcome' || s.modal?.type === 'complete');

  return (
    // Clicking the HUD must not move keyboard focus, or Space would press the last button again.
    <div className={`pointer-events-none absolute inset-0 z-20 transition-opacity duration-300 select-none ${quiet ? 'opacity-0' : ''}`} onMouseDown={(e) => e.preventDefault()}>
      {(inHazard || health < 30) && <div className="absolute inset-0 shadow-[inset_0_0_140px_rgba(190,40,30,0.5)]" />}

      <div className="absolute top-3 left-3 md:top-5 md:left-5">
        <MissionPanel engine={engine} />
      </div>

      <div className="absolute top-3 left-1/2 hidden w-56 -translate-x-1/2 md:block lg:w-96">
        <Compass engine={engine} />
      </div>

      <div className="pointer-events-auto absolute top-3 right-3 flex flex-col items-end gap-1.5 md:top-5 md:right-5">
        <div className="flex items-start gap-1.5">
          <button className="hud-panel grid h-8 w-8 place-items-center text-bone/80 hover:text-bone" onClick={onPause} aria-label={t('game.pause')} title="Esc">
            <Pause size={15} />
          </button>
          <Minimap engine={engine} onOpen={onMap} />
        </div>
        <Danger />
        <OrionWidget onChat={onChat} />
      </div>

      <MissionCard engine={engine} />
      <Picked />

      <AnimatePresence>
        {warning && (
          <motion.div className="absolute inset-x-0 top-[44%] flex justify-center xl:top-[21%]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="alert">
            <p className="flex w-full items-center justify-center gap-3 bg-gradient-to-r from-transparent via-black/75 to-transparent px-6 py-2.5 text-center font-display text-2xl font-semibold text-danger">
              <AlertTriangle size={20} className="shrink-0" />
              {p(warning)}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom: vitals | quick slots | prompt. On narrow screens the outer two sit above the slots. */}
      <div className="absolute bottom-28 left-3 md:left-5 lg:bottom-5">
        <Vitals />
      </div>
      <div className="absolute right-3 bottom-28 md:right-5 lg:bottom-5">
        <Prompt engine={engine} />
      </div>
      <div className="absolute inset-x-0 bottom-3 flex justify-center lg:bottom-5">
        <QuickBar engine={engine} onInventory={onInventory} />
      </div>
      <AnimatePresence>
        {subtitle && subtitlesOn && (
          <motion.p
            key={subtitle.text}
            className="absolute inset-x-0 bottom-60 mx-auto w-fit max-w-[min(38rem,90vw)] bg-black/70 px-4 py-2 text-center text-lg leading-snug text-bone lg:bottom-32"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <span className={`mr-2 font-display font-semibold ${subtitle.tone === 'warn' ? 'text-danger' : subtitle.tone === 'cold' ? 'text-blood' : 'text-cyan'}`}>ORION</span>
            {subtitle.text}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
