/**
 * DisasterEngine — the reusable, data-driven core of every scenario.
 *
 * It is framework-agnostic: the Phaser scene feeds it the player position each
 * frame and renders what it exposes (hazard level, active walls/objects);
 * React overlays read `useRuntime` for HUD/modals and call `choose()` etc.
 * Persistent consequences go through `useGame.applyEffects`.
 */
import { TRAVEL, handicap, isStepBack, judge, secondsFor } from './consequences';
import { buildReport, emptyRun, type LossCause, type RunLog } from '../report';
import { stepStamina } from './stamina';
import type { ActionDef, Condition, Decision, DecisionOption, Effects, MapObject, Outcome, Rect, ScenarioConfig } from './types';
import { useRuntime } from './runtimeStore';
import { useGame, type ProgressState } from '../../store/gameStore';
import { CHAPTER_MAP } from '../../features/story/chapters';
import { pNow } from '../../locales/i18n';
import { sfx } from '../../services/audio';
import { speak } from '../../services/voice';
import { toast } from '../../store/uiStore';
import { logCompletion, logDecision } from '../../services/saveService';
import { CARRY_CAPACITY, ITEMS, carryWeight, type ItemId } from '../../features/inventory/items';

type EngineEvent = 'world' | 'teleport' | 'shake' | 'cover' | 'passage' | 'complete' | 'fail';
type Listener = (payload?: unknown) => void;

/** Differences a renderer may need. The 2D scene uses none; the 3D world walks slower and has real water depth. */
export interface WorldRules {
  /** Hazard gained per second, instead of the scenario's own rate. */
  rate?: number;
  timePenalty?: number;
  /** Energy lost per second in water. */
  drain?: number;
  /** Depth of the hazard at the player, in metres. Replaces the map-distance estimate and the high-ground list. */
  depth?: () => number;
  /** Depth that starts to hurt, in the unit `depth` returns (map pixels by default). */
  deep?: number;
  /** Is the player under cover? Replaces standing near a cover spot. */
  cover?: () => boolean;
  /** Timed events wait this many times longer. */
  clock?: number;
  /** The world has rooms that passages lead to. */
  rooms?: boolean;
}

const inRect = (x: number, y: number, r: Rect) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export class DisasterEngine {
  readonly cfg: ScenarioConfig;
  readonly checkpoint: ProgressState;
  t = 0;
  hazard = 0;
  hazardActive = false;
  phase = 'explore';
  stability = 100;
  shakeUntil = 0;
  shakeIntensity = 0.006;
  finished = false;
  private fired = new Set<string>();
  private seenFlags = new Set<string>();
  private listeners = new Map<EngineEvent, Listener[]>();
  private pendingDamage = 0;
  private pendingEnergy = 0;
  private flushTimer = 0;
  private hudTimer = 0;
  private goodThisRun = 0;
  /** Everything the survival report is made of. */
  readonly runLog: RunLog;
  private discoveriesAtStart: number;
  /** Last known player position and facing (radians, 0 = east, clockwise on screen). Read by the minimap and compass. */
  player: { x: number; y: number };
  heading = 0;
  stamina = 100;
  /** Out of breath: no sprinting until stamina recovers to 25. */
  exhausted = false;
  lightOn = true;
  private flareUntil = 0;
  private pendingHydration = 0;
  private pendingFood = 0;
  /** True while the player stands in a cover spot (earthquake). */
  inCover = false;

  private readonly world: WorldRules;

  constructor(cfg: ScenarioConfig, world: WorldRules = {}) {
    this.cfg = cfg;
    this.world = world;
    this.player = { ...cfg.spawn };
    const g = useGame.getState();
    this.travel();
    // Every mission starts outside, also when the last visit ended in a shelter.
    if (g.progress.flags.includes('in_bunker')) g.applyEffects({ clearFlags: ['in_bunker'] }, { silent: true });
    for (const k of ['health', 'energy', 'hydration', 'food'] as const) {
      const v = useGame.getState().progress[k];
      if (v < 30) g.applyEffects({ [k]: 30 - v }, { silent: true });
    }
    this.checkpoint = structuredClone(useGame.getState().progress);
    const { health, food, hydration, inventory } = this.checkpoint;
    this.runLog = emptyRun({ health, food, hydration, items: { ...inventory } });
    this.discoveriesAtStart = this.checkpoint.discoveries.length;
    this.seenFlags = new Set(this.checkpoint.flags);
    useRuntime.getState().set({
      scenario: cfg,
      phase: 'explore',
      objective: cfg.objective,
      warning: null,
      hazard: 0,
      hazardActive: false,
      stability: 100,
      shaking: false,
      inHazard: false,
      elapsed: 0,
      prompt: null,
      stamina: 100,
      exhausted: false,
      inCover: false,
      lightOn: true,
      explored: this.explored(),
      modal: null,
      subtitle: null,
      picked: null,
    });
  }

  /** The way from the last mission to this one: hours of walking. Happens once, not again on a retry. */
  private travel() {
    const g = useGame.getState();
    const flag = `entered:${this.cfg.id}`;
    if (g.progress.flags.includes(flag)) return;
    const first = this.cfg.chapter === 'prologue';
    const bad = first ? 0 : g.progress.injuries.length;
    g.applyEffects({ flags: [flag], ...(first ? {} : { food: TRAVEL.food, hydration: TRAVEL.hydration, health: bad * TRAVEL.perInjury }) }, { silent: true });
    if (bad) useGame.setState((s) => ({ progress: { ...s.progress, injuries: s.progress.injuries.map((i) => ({ ...i, worse: true })) } }));
  }

  // ---------------------------------------------------------------- events
  on(evt: EngineEvent, fn: Listener) {
    this.listeners.set(evt, [...(this.listeners.get(evt) ?? []), fn]);
    return () => {
      this.listeners.set(evt, (this.listeners.get(evt) ?? []).filter((x) => x !== fn));
    };
  }
  private emit(evt: EngineEvent, payload?: unknown) {
    this.listeners.get(evt)?.forEach((fn) => fn(payload));
  }

  // ------------------------------------------------------------ conditions
  check(c?: Condition): boolean {
    if (!c) return true;
    const p = useGame.getState().progress;
    if (c.flags?.some((f) => !p.flags.includes(f))) return false;
    if (c.notFlags?.some((f) => p.flags.includes(f))) return false;
    if (c.items?.some((i) => !p.inventory[i])) return false;
    if (c.notItems?.some((i) => !!p.inventory[i])) return false;
    if (c.minHazard !== undefined && this.hazard < c.minHazard) return false;
    if (c.maxHazard !== undefined && this.hazard > c.maxHazard) return false;
    if (c.phase && c.phase !== this.phase) return false;
    if (c.minHealth !== undefined && p.health < c.minHealth) return false;
    if (c.minEnergy !== undefined && p.energy < c.minEnergy) return false;
    if (c.minStamina !== undefined && this.stamina < c.minStamina) return false;
    if (c.notInjured?.some((i) => p.injuries.some((x) => x.id === i))) return false;
    return true;
  }

  has(item: ItemId) {
    return !!useGame.getState().progress.inventory[item];
  }

  get paused() {
    return this.finished || useRuntime.getState().modal !== null;
  }

  get shaking() {
    return this.t < this.shakeUntil;
  }

  /** Player chose "Drop, Cover, Hold On": frozen in place and protected while shaking. */
  get holding() {
    return this.shaking && useGame.getState().progress.flags.includes('covered');
  }

  objectActive(o: MapObject) {
    if (!this.check(o.visibleWhen)) return false;
    if (o.kind === 'item' && useGame.getState().progress.flags.includes(`got:${this.cfg.id}:${o.id}`)) return false;
    return true;
  }

  get encumbered() {
    return carryWeight(useGame.getState().progress.inventory) > CARRY_CAPACITY;
  }

  get canSprint() {
    return !this.exhausted && this.stamina > 0 && !this.encumbered && handicap(useGame.getState().progress.injuries).sprint;
  }

  /** Speed multiplier from load, exhaustion, injuries and shaking ground. Both renderers use it. */
  get pace() {
    const { energy, injuries } = useGame.getState().progress;
    return (this.encumbered ? 0.8 : 1) * (energy < 15 ? 0.7 : 1) * handicap(injuries).pace * (this.shaking && !this.inCover ? 0.6 : 1);
  }

  /** How far the player sees in fog: a burning flare beats the flashlight, which beats nothing. */
  get vision(): 'dark' | 'light' | 'flare' {
    if (this.t < this.flareUntil) return 'flare';
    return this.lightOn && this.has('flashlight') ? 'light' : 'dark';
  }

  private decided(id: string) {
    return useGame.getState().progress.flags.includes(`decided:${this.cfg.id}:${id}`);
  }

  explored() {
    const decisions = Object.keys(this.cfg.decisions);
    const logs = Object.values(this.cfg.logs);
    const found = useGame.getState().progress.discoveries;
    return {
      done: decisions.filter((d) => this.decided(d)).length + logs.filter((l) => found.includes(l.id)).length,
      total: decisions.length + logs.length,
    };
  }

  /** What the compass points at: the mission goal once it is reachable, otherwise the nearest open decision. */
  waypoint(): MapObject | null {
    const active = this.cfg.objects.filter((o) => this.objectActive(o));
    const goal = active.find((o) => o.kind === 'goal' && this.check(o.requires));
    if (goal) return goal;
    const { x, y } = this.player;
    return (
      active
        .filter((o) => o.kind === 'decision' && !o.hidden && !this.decided(o.decisionId!))
        .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0] ?? null
    );
  }

  /** Use an item during a mission. Returns true if it did something. */
  useItem(id: ItemId): boolean {
    if (this.finished || !this.has(id)) return false;
    if (id === 'flashlight') {
      this.lightOn = !this.lightOn;
      useRuntime.getState().set({ lightOn: this.lightOn });
      sfx('click');
      return true;
    }
    if (id === 'flare') {
      if (this.vision === 'flare') return false;
      this.flareUntil = this.t + 25;
      useGame.getState().applyEffects({ removeItems: ['flare'] }, { silent: true });
      toast(pNow({ en: 'Flare lit: 25 seconds of light', hi: 'फ़्लेयर जला: 25 सेकंड की रोशनी' }), 'good');
      sfx('whoosh');
      return true;
    }
    if (ITEMS[id].use) return useGame.getState().useItem(id);
    return false;
  }

  /** Surface line of flood water / front of the mud flow, in world y. */
  hazardY(): number | null {
    const h = this.cfg.hazard;
    if ((h.kind !== 'flood' && h.kind !== 'landslide') || h.fromY === undefined || h.toY === undefined) return null;
    return h.fromY + (h.toY - h.fromY) * (this.hazard / 100);
  }

  onHighGround(x: number, y: number) {
    return this.cfg.highGround.some((g) => this.check(g.activeWhen) && inRect(x, y, g));
  }

  /** Is the player caught by the moving hazard (deep water / mud)? Returns depth in px or 0. */
  hazardDepth(x: number, y: number) {
    if (this.world.depth) return this.world.depth();
    const hy = this.hazardY();
    if (hy === null || this.onHighGround(x, y)) return 0;
    const area = this.cfg.hazard.area;
    if (area && (x < area.x || x > area.x + area.w)) return 0;
    if (this.cfg.hazard.kind === 'flood') return y > hy ? y - hy : 0;
    return y < hy ? hy - y : 0; // landslide flows downward from the top
  }

  // ----------------------------------------------------------------- tick
  update(dt: number, px: number, py: number, moving = false, sprinting = false) {
    if (this.finished) return;
    const dx = px - this.player.x;
    const dy = py - this.player.y;
    if (moving && Math.hypot(dx, dy) > 0.2) this.heading = Math.atan2(dy, dx);
    this.player = { x: px, y: py };
    const rt = useRuntime.getState();
    if (rt.modal) return; // world frozen while a dialog is open
    this.t += dt;

    // Hazard progression
    if (this.hazardActive) {
      this.hazard = Math.min(100, this.hazard + (this.world.rate ?? this.cfg.hazard.rate) * dt);
    }
    if (this.shaking) this.stability = Math.max(5, this.stability - dt * 1.6);

    // Hazard damage
    const g = useGame.getState();
    const depth = this.hazardDepth(px, py);
    let inHazard = false;
    let wading = false;
    if (depth > 0) {
      inHazard = true;
      this.pendingEnergy -= (this.world.drain ?? 4) * dt;
      // With real depths the HUD can tell wading from drowning.
      wading = !!this.world.depth;
      if (depth > (this.world.deep ?? 40)) {
        wading = false;
        let dps = this.cfg.hazard.dps ?? 8;
        if (this.cfg.hazard.kind === 'flood' && this.has('life_jacket')) dps /= 2;
        this.hurt('hazard', dps * dt);
      }
    }
    // Someone holding on under a table is protected from falling glass and shelves, and couldn't walk away from them.
    for (const z of this.holding ? [] : this.cfg.dangerZones) {
      if (this.check(z.activeWhen) && inRect(px, py, z)) {
        inHazard = true;
        wading = false;
        this.hurt('zone', z.dps * dt);
      }
    }
    const body = handicap(g.progress.injuries);
    if (body.bleed) this.hurt('injury', body.bleed * dt);
    if (g.progress.energy <= 0) this.hurt('neglect', 1.5 * dt);
    if (moving) this.pendingEnergy -= 0.3 * dt;
    else if (!inHazard && g.progress.energy < 60 && g.progress.food > 10) this.pendingEnergy += 0.4 * dt;

    // Thirst: slow at rest, faster on the move. Empty hurts.
    this.pendingHydration -= (0.05 + (moving ? 0.05 : 0) + (sprinting ? 0.15 : 0)) * body.thirst * dt;
    if (g.progress.hydration <= 0) this.hurt('neglect', dt);

    // Hunger: slower than thirst, but a ration is needed sooner or later.
    this.pendingFood -= (0.06 + (moving ? 0.03 : 0) + (sprinting ? 0.06 : 0)) * dt;
    if (g.progress.food <= 0) this.hurt('neglect', 0.5 * dt);

    // Stamina: about 5 seconds of sprinting, recovering more slowly when dehydrated.
    if (sprinting) this.pendingEnergy -= 0.5 * dt;
    ({ stamina: this.stamina, exhausted: this.exhausted } = stepStamina(this, dt, sprinting, g.progress.hydration < 20, body.breath));

    // Cover (earthquake): holding on under cover, or standing at a cover spot
    this.inCover = this.holding || (this.world.cover ? this.world.cover() : this.cfg.objects.some(
      (o) => o.kind === 'cover' && this.objectActive(o) && Math.hypot(o.x - px, o.y - py) < (o.radius ?? 46),
    ));

    // Goals that complete by walking into them
    for (const o of this.cfg.objects) {
      if (o.kind === 'goal' && o.auto && this.objectActive(o) && this.check(o.requires)) {
        if (Math.hypot(o.x - px, o.y - py) < (o.radius ?? 60)) {
          this.complete();
          return;
        }
      }
    }

    // Events
    this.runTriggers(px, py);

    // Flush accumulated damage twice per second (keeps saves/toasts calm)
    this.flushTimer += dt;
    if (this.flushTimer > 0.5) {
      this.flushTimer = 0;
      this.flushDamage();
      if (useGame.getState().progress.health <= 0) {
        this.fail({ en: 'Your injuries were too severe.', hi: 'आपकी चोटें बहुत गंभीर थीं।' });
        return;
      }
      if (this.hazard >= 100 && this.hazardDepth(px, py) > (this.world.deep ?? 0)) {
        this.fail(
          this.cfg.hazard.kind === 'flood'
            ? { en: 'The flood peaked before you reached safety.', hi: 'सुरक्षित स्थान तक पहुँचने से पहले बाढ़ चरम पर पहुँच गई।' }
            : { en: 'The slope gave way before you reached safety.', hi: 'सुरक्षित स्थान तक पहुँचने से पहले ढलान ढह गई।' },
        );
        return;
      }
    }

    // HUD refresh ~10 Hz
    this.hudTimer += dt;
    if (this.hudTimer > 0.1) {
      this.hudTimer = 0;
      rt.set({
        hazard: this.hazard,
        hazardActive: this.hazardActive,
        stability: this.stability,
        shaking: this.shaking,
        inHazard: inHazard && !wading,
        elapsed: this.t,
        phase: this.phase,
        stamina: this.stamina,
        exhausted: this.exhausted,
        inCover: this.inCover,
        explored: this.explored(),
      });
    }
  }

  private hurt(cause: LossCause, amount: number) {
    this.pendingDamage += amount;
    this.runLog.losses[cause] += amount;
  }

  /** Health lost at once, outside of a decision. */
  strike(cause: LossCause, amount: number, injuries: Effects['injuries'] = []) {
    this.runLog.losses[cause] += amount;
    this.injure(injuries);
    useGame.getState().applyEffects({ health: -amount, injuries });
  }

  private injure(list: Effects['injuries'] = []) {
    const have = useGame.getState().progress.injuries;
    for (const i of list) if (!have.some((x) => x.id === i)) this.runLog.injuries.push(i);
  }

  private flushDamage() {
    const dmg = Math.round(this.pendingDamage);
    const en = Math.round(this.pendingEnergy);
    const water = Math.round(this.pendingHydration);
    const food = Math.round(this.pendingFood);
    if (dmg !== 0 || en !== 0 || water !== 0 || food !== 0) {
      useGame.getState().applyEffects({ health: -dmg, energy: en, hydration: water, food }, { silent: true });
      this.pendingHydration -= water;
      this.pendingFood -= food;
      if (dmg) {
        this.pendingDamage -= dmg;
      }
      if (en) this.pendingEnergy -= en;
    }
  }

  /** Called by the scene when a falling rock lands near the player. */
  debrisImpact(x: number, y: number) {
    const { x: px, y: py } = this.player;
    if (Math.hypot(px - x, py - y) > 38 || this.inCover || this.finished) return false;
    let dmg = this.cfg.hazard.debrisDamage ?? 12;
    if (this.has('helmet')) dmg = Math.round(dmg / 2);
    this.runLog.losses.debris += dmg;
    useGame.getState().applyEffects({ health: -dmg }, { silent: true });
    toast(`-${dmg} ❤`, 'bad');
    return true;
  }

  private runTriggers(px: number, py: number) {
    const flags = useGame.getState().progress.flags;
    const newFlags = flags.filter((f) => !this.seenFlags.has(f));
    newFlags.forEach((f) => this.seenFlags.add(f));
    if (newFlags.length) this.emit('world');

    for (const ev of this.cfg.events) {
      if (this.fired.has(ev.id)) continue;
      let hit = false;
      switch (ev.trigger.type) {
        case 'time':
          hit = this.t >= ev.trigger.at * (this.world.clock ?? 1);
          break;
        case 'zone':
          hit = inRect(px, py, ev.trigger.rect);
          break;
        case 'flag':
          hit = flags.includes(ev.trigger.flag);
          break;
        case 'hazard':
          hit = this.hazard >= ev.trigger.level;
          break;
      }
      if (hit && this.check(ev.when)) {
        this.fired.add(ev.id);
        this.run(ev.actions);
        if (useRuntime.getState().modal) return; // an action opened a dialog
      }
    }
  }

  // --------------------------------------------------------------- actions
  run(actions: ActionDef[] = []) {
    const rt = useRuntime.getState();
    for (const a of actions) {
      switch (a.type) {
        case 'orion':
          this.orion(a.text, a.tone ?? 'calm');
          break;
        case 'warning':
          rt.set({ warning: a.text });
          sfx('alarm');
          setTimeout(() => {
            if (useRuntime.getState().warning === a.text) useRuntime.getState().set({ warning: null });
          }, 6000);
          break;
        case 'objective':
          rt.set({ objective: a.text });
          break;
        case 'startHazard':
          this.hazardActive = true;
          break;
        case 'stopHazard':
          this.hazardActive = false;
          break;
        case 'phase':
          this.phase = a.phase;
          break;
        case 'shake':
          this.shakeUntil = this.t + a.seconds;
          if (a.seconds <= 0) break;
          this.shakeIntensity = a.intensity ?? 0.006;
          sfx('quake');
          this.emit('shake', { seconds: a.seconds, intensity: this.shakeIntensity });
          break;
        case 'flag':
          useGame.getState().applyEffects({ flags: [a.flag] }, { silent: true });
          this.emit('world');
          break;
        case 'decision':
          this.openDecision(a.id);
          break;
        case 'effects':
          useGame.getState().applyEffects(a.effects);
          break;
      }
    }
  }

  orion(text: Parameters<typeof pNow>[0], tone: 'calm' | 'warn' | 'cold' = 'calm') {
    const line = pNow(text);
    useRuntime.getState().set({ subtitle: { text: line, tone } });
    useGame.getState().addChat({ role: 'orion', content: line, ts: Date.now() });
    sfx('orion');
    speak(line);
    const shown = line;
    setTimeout(() => {
      if (useRuntime.getState().subtitle?.text === shown) useRuntime.getState().set({ subtitle: null });
    }, Math.max(4500, line.length * 60));
  }

  // ----------------------------------------------------------- interaction
  interact(o: MapObject) {
    if (this.finished || useRuntime.getState().modal) return;
    if (!this.check(o.requires)) {
      toast(pNow(o.lockedText ?? { en: 'Locked.', hi: 'बंद है।' }), 'bad');
      sfx('fail');
      return;
    }
    const game = useGame.getState();
    if (o.kind === 'passage' && this.world.rooms) {
      if (o.effects) game.applyEffects(o.effects);
      this.emit('passage', o);
      return;
    }
    switch (o.kind) {
      case 'item': {
        const items: ItemId[] = o.item ? Array(o.qty ?? 1).fill(o.item) : [];
        game.applyEffects({ ...(o.effects ?? {}), items, flags: [...(o.effects?.flags ?? []), `got:${this.cfg.id}:${o.id}`] }, { silent: true });
        if (items.length) useRuntime.getState().set({ picked: { items, at: Date.now() } });
        if (o.text) this.orion(o.text);
        this.emit('world');
        break;
      }
      case 'passage':
      case 'log': {
        const log = o.logId ? this.cfg.logs[o.logId] : undefined;
        if (!log) return;
        const first = !game.progress.discoveries.includes(log.id);
        if (first) game.applyEffects({ discover: log.id, xp: 20, suspicion: log.suspicion ?? 0, ...(o.effects ?? {}) });
        useRuntime.getState().set({ modal: { type: 'log', logId: log.id } });
        sfx('click');
        break;
      }
      case 'decision':
        if (o.decisionId) this.openDecision(o.decisionId);
        break;
      case 'goal':
        this.complete();
        break;
      case 'sign':
      case 'cover':
        if (o.effects) game.applyEffects(o.effects);
        if (o.kind === 'cover') this.emit('cover', o);
        if (o.text) useRuntime.getState().set({ modal: { type: 'sign', title: o.label, text: o.text } });
        break;
    }
  }

  openDecision(id: string) {
    const d = this.cfg.decisions[id];
    if (!d) return;
    if (d.once && useGame.getState().progress.flags.includes(`decided:${this.cfg.id}:${id}`)) {
      toast(pNow({ en: 'You already made this choice.', hi: 'आप यह फ़ैसला पहले ही कर चुके हैं।' }), 'info');
      return;
    }
    this.flushDamage();
    useRuntime.getState().set({ modal: { type: 'decision', decision: d, openedAt: Date.now() } });
    sfx('alarm');
    if (d.orion) this.orion(d.orion.text, d.orion.reliable ? 'calm' : 'warn');
  }

  optionAvailable(d: Decision, optionId: string) {
    const opt = d.options.find((o) => o.id === optionId);
    return !!opt && this.check(opt.requires);
  }

  verify(d: Decision) {
    const g = useGame.getState();
    g.bump('verified');
    if (d.orion && !d.orion.reliable) g.applyEffects({ suspicion: 4, trust: -3 }, { silent: true });
    g.evaluate();
  }

  /** What would happen if the player chose this option right now. */
  outcomeOf(opt: DecisionOption): Outcome {
    return opt.outcomes.find((oc) => this.check(oc.when)) ?? opt.outcomes[opt.outcomes.length - 1];
  }

  choose(d: Decision, optionId: string) {
    const opt = d.options.find((o) => o.id === optionId) ?? d.options[0];
    const outcome = this.outcomeOf(opt);
    const seconds = secondsFor(opt, outcome);
    if (!isStepBack(outcome)) this.runLog.choices.push(judge(d, opt, (o) => this.outcomeOf(o), (o) => this.check(o.requires), this.t, this.stamina));
    this.injure(outcome.effects.injuries);
    const g = useGame.getState();
    const repeat = g.progress.flags.includes(`chose:${d.id}:${opt.id}`);
    const e: Effects = { ...outcome.effects };
    e.flags = [...(e.flags ?? []), `decided:${this.cfg.id}:${d.id}`, `chose:${d.id}:${opt.id}`];
    // Following ORION's unreliable advice quietly raises its trust; ignoring it raises suspicion.
    if (d.orion) {
      if (d.orion.optionId === opt.id) e.trust = (e.trust ?? 0) + 4;
      else if (!d.orion.reliable) e.suspicion = (e.suspicion ?? 0) + 3;
    }
    // Time passes for the disaster too. A few outcomes set their own figure.
    this.t += seconds;
    const rise = e.hazard ?? (this.hazardActive ? (this.world.rate ?? this.cfg.hazard.rate) * seconds : 0);
    if (rise) this.hazard = Math.min(99, this.hazard + rise);
    g.applyEffects(e);
    if (!repeat) {
      g.recordDecision({ scenario: this.cfg.id, decisionId: d.id, optionId: opt.id, quality: outcome.quality });
      if (outcome.quality === 'good') this.goodThisRun++;
      logDecision(this.cfg.id, d.id, opt.id);
    }
    sfx(outcome.quality === 'bad' ? 'damage' : outcome.quality === 'good' ? 'success' : 'click');
    useRuntime.getState().set({ modal: { type: 'outcome', decision: d, optionId: opt.id, outcome, seconds } });
    this.emit('world');
  }

  /** Called when the outcome dialog is dismissed. */
  resolveOutcome(outcome: Outcome) {
    useRuntime.getState().set({ modal: null });
    if (outcome.teleport) this.emit('teleport', outcome.teleport);
    if (useGame.getState().progress.health <= 0) {
      this.fail({ en: 'That choice cost you everything.', hi: 'उस फ़ैसले ने आपसे सब कुछ छीन लिया।' });
      return;
    }
    if (outcome.result === 'fail') {
      this.fail(outcome.text);
      return;
    }
    this.run(outcome.then);
    if (outcome.result === 'complete') this.complete();
  }

  closeModal() {
    useRuntime.getState().set({ modal: null });
  }

  // ----------------------------------------------------------- completion
  complete() {
    if (this.finished) return;
    this.finished = true;
    this.flushDamage();
    const g = useGame.getState();
    const r = this.cfg.rewards;
    const p = g.progress;
    const disc = p.discoveries.length - this.discoveriesAtStart;
    const breakdown = [
      { label: 'base', value: r.base },
      { label: 'health', value: Math.round(p.health * r.healthWeight) },
      { label: 'good', value: this.goodThisRun * r.goodBonus },
      { label: 'logs', value: disc * r.discoveryBonus },
      { label: 'time', value: -Math.round(this.t * (this.world.timePenalty ?? r.timePenalty)) },
    ];
    const score = Math.max(50, breakdown.reduce((s, b) => s + b.value, 0));
    const report = buildReport(this.cfg, this.runLog, { seconds: this.t, ...p });
    g.applyEffects(r.completion);
    g.completeScenario(this.cfg.id, score, { rating: report.rating, grade: report.grade });
    const next = CHAPTER_MAP[this.cfg.chapter].next;
    g.setChapter(next);
    logCompletion(this.cfg.id, score);
    sfx('success');
    useRuntime.getState().set({
      modal: { type: 'complete', score, report, breakdown, nextScenario: !!CHAPTER_MAP[next].scenario },
      hazardActive: false,
    });
    this.emit('complete');
  }

  fail(reason: Parameters<typeof pNow>[0] & object) {
    if (this.finished) return;
    this.finished = true;
    sfx('fail');
    useRuntime.getState().set({ modal: { type: 'fail', reason } });
    this.emit('fail');
  }

  /** Restore the checkpoint taken when the scenario started. */
  restoreCheckpoint(countDeath = true) {
    const g = useGame.getState();
    const deaths = (g.progress.counters.deaths ?? 0) + (countDeath ? 1 : 0);
    const achievements = g.progress.achievements;
    g.restore({ ...structuredClone(this.checkpoint), achievements, counters: { ...this.checkpoint.counters, deaths } });
  }
}
