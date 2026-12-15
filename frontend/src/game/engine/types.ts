/**
 * Disaster Engine data model.
 *
 * Every playable scenario (crash site, flood, earthquake, landslide, facility)
 * is a `ScenarioConfig` assembled from four modules in game/disasters/<id>/:
 *   config.ts    – map layout, theme, hazard parameters, objects
 *   events.ts    – timed / zone / flag triggered events
 *   decisions.ts – decision points with options and conditional outcomes
 *   rewards.ts   – completion rewards and scoring
 * See docs/DISASTER_ENGINE_GUIDE.md.
 */
import type { L } from '../../locales/i18n';
import type { ItemId } from '../../features/inventory/items';
import type { ChapterId } from '../../features/story/chapters';
import type { InjuryId } from './consequences';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A condition over the player's state. All specified clauses must hold. */
export interface Condition {
  flags?: string[];
  notFlags?: string[];
  items?: ItemId[];
  notItems?: ItemId[];
  minHazard?: number;
  maxHazard?: number;
  minHealth?: number;
  minEnergy?: number;
  minStamina?: number;
  /** None of these injuries. */
  notInjured?: InjuryId[];
  phase?: string;
}

/** State changes applied by decisions, pickups and events. */
export interface Effects {
  health?: number;
  energy?: number;
  hydration?: number;
  food?: number;
  injuries?: InjuryId[];
  /** Treats every injury. */
  heal?: boolean;
  /** Extra seconds on top of the option's own. */
  time?: number;
  xp?: number;
  credits?: number;
  score?: number;
  trust?: number;
  suspicion?: number;
  items?: ItemId[];
  removeItems?: ItemId[];
  flags?: string[];
  clearFlags?: string[];
  /** Advance the scenario hazard instantly (represents time consumed). */
  hazard?: number;
  discover?: string;
}

export type ThemeId = 'crash' | 'flood' | 'station' | 'mountain' | 'facility';

export type ObjectKind =
  | 'item' // pick up once
  | 'log' // readable data log, adds a discovery
  | 'decision' // opens a decision
  | 'goal' // reaching / interacting completes the mission
  | 'cover' // earthquake cover spot (protects while shaking)
  | 'passage' // a way into or out of a room; where rooms can't be entered it reads its log instead
  | 'sign'; // flavour text only

export type Sprite =
  | 'crate'
  | 'locker'
  | 'debris'
  | 'console'
  | 'terminal'
  | 'car'
  | 'door'
  | 'ladder'
  | 'gate'
  | 'desk'
  | 'shelf'
  | 'bridge'
  | 'beacon'
  | 'bench'
  | 'hatch'
  | 'cave'
  | 'core'
  | 'person'
  | 'breach'
  | 'datapad'
  | 'pickup';

export interface MapObject {
  id: string;
  kind: ObjectKind;
  sprite: Sprite;
  x: number;
  y: number;
  label: L;
  item?: ItemId;
  qty?: number;
  logId?: string;
  decisionId?: string;
  /** Text shown for 'sign' objects or when an item is picked up. */
  text?: L;
  /** Object only exists while this holds. */
  visibleWhen?: Condition;
  /** Interaction requires this; otherwise `lockedText` is shown. */
  requires?: Condition;
  lockedText?: L;
  /** Effects applied on interaction (pickups / signs). */
  effects?: Effects;
  /** Not announced: the compass ignores it and the map shows it only up close. */
  hidden?: boolean;
  /** Goals: completes automatically when the player walks into radius. */
  auto?: boolean;
  radius?: number;
}

export interface Wall extends Rect {
  id?: string;
  /** Visual style. 'building' draws a roof, 'rubble' draws rocks. */
  style?: 'building' | 'wall' | 'rubble' | 'fence' | 'cliff' | 'water' | 'glass';
  label?: L;
  /** Wall only exists while this holds (e.g. a gate removed by a flag). */
  activeWhen?: Condition;
}

/** Areas drawn above the hazard layer (rooftops, ridges) and immune to it. */
export interface HighGround extends Rect {
  label?: L;
  activeWhen?: Condition;
}

/** Static danger zones (fire, live wires, cracked floor) that hurt while inside. */
export interface DangerZone extends Rect {
  id: string;
  kind: 'fire' | 'wire' | 'crack' | 'mud' | 'glass';
  dps: number;
  label: L;
  activeWhen?: Condition;
}

export type HazardKind = 'none' | 'flood' | 'quake' | 'landslide' | 'lockdown';

export interface HazardConfig {
  kind: HazardKind;
  /** Hazard level gained per second once active (0..100). */
  rate: number;
  /** Flood: water surface y at level 0 and level 100. Landslide: mud front y at 0/100. */
  fromY?: number;
  toY?: number;
  /** Health lost per second when caught by the hazard (deep water / mud). */
  dps?: number;
  /** Quake/landslide: falling debris per second while the hazard is active & shaking. */
  debrisRate?: number;
  debrisDamage?: number;
  /** Debris falls only inside this area. */
  debrisArea?: Rect;
  /** Flood/landslide only affect this horizontal band (defaults to the whole map). */
  area?: Rect;
}

export type ActionDef =
  | { type: 'orion'; text: L; tone?: 'calm' | 'warn' | 'cold' }
  | { type: 'warning'; text: L }
  | { type: 'objective'; text: L }
  | { type: 'startHazard' }
  | { type: 'stopHazard' }
  | { type: 'phase'; phase: string }
  | { type: 'shake'; seconds: number; intensity?: number }
  | { type: 'flag'; flag: string }
  | { type: 'decision'; id: string }
  | { type: 'effects'; effects: Effects };

export type Trigger =
  | { type: 'time'; at: number } // seconds since scenario start
  | { type: 'zone'; rect: Rect } // player enters rect
  | { type: 'flag'; flag: string } // a flag becomes set
  | { type: 'hazard'; level: number }; // hazard reaches level

export interface ScenarioEvent {
  id: string;
  trigger: Trigger;
  when?: Condition;
  actions: ActionDef[];
}

export type OutcomeQuality = 'good' | 'risky' | 'bad';

export interface Outcome {
  when?: Condition;
  quality: OutcomeQuality;
  text: L;
  effects: Effects;
  /** Real-world preparedness note shown after the decision. */
  insight?: L;
  /** Move the player (e.g. climbed onto a roof). */
  teleport?: { x: number; y: number };
  /** Follow-up actions (ORION lines, phase changes, another decision). */
  then?: ActionDef[];
  result?: 'continue' | 'complete' | 'fail';
}

export interface DecisionOption {
  id: string;
  label: L;
  detail?: L;
  requires?: Condition;
  /** Seconds it takes. The danger grows meanwhile. */
  time?: number;
  /** What it takes for this to go well; shown to the player with what they have. Match it with the first outcome's `when`. */
  favours?: Condition;
  outcomes: Outcome[]; // first whose `when` matches is used
}

export interface Decision {
  id: string;
  title: L;
  prompt: L;
  /** ORION's recommendation; `reliable: false` marks scenario-controlled misleading advice. */
  orion?: { optionId: string; text: L; confidence: number; reliable: boolean };
  /** Field manual guidance revealed by "Verify". */
  manual?: L;
  options: DecisionOption[];
  /** Seconds before the default option is forced (urgent decisions). */
  timeLimit?: number;
  defaultOption?: string;
  /** Can the player close the dialog without choosing? */
  dismissable?: boolean;
  /** Decision can be taken only once. */
  once?: boolean;
}

export interface DataLog {
  id: string;
  title: L;
  body: L;
  /** Raises suspicion of ORION when read. */
  suspicion?: number;
}

export interface OrionKnowledge {
  /** What ORION says when asked about the situation. */
  status: L[];
  /** Survival advice for this scenario. */
  advice: L[];
  /** Questions suggested in the chat panel. */
  suggestions: L[];
  /** Keyword-matched scenario-specific answers. */
  topics: { keywords: string[]; reply: L; suspicion?: number }[];
}

export interface Theme {
  id: ThemeId;
  ground: number;
  groundAlt: number;
  accent: number;
  rain: boolean;
  fog: number; // 0..1 darkness/fog strength
  ambient: 'wind' | 'rain' | 'hum' | 'storm';
}

export interface ScenarioConfig {
  id: string;
  chapter: ChapterId;
  title: L;
  mission: L;
  intro: L;
  theme: Theme;
  world: { w: number; h: number };
  spawn: { x: number; y: number };
  walls: Wall[];
  highGround: HighGround[];
  dangerZones: DangerZone[];
  objects: MapObject[];
  hazard: HazardConfig;
  events: ScenarioEvent[];
  decisions: Record<string, Decision>;
  logs: Record<string, DataLog>;
  orion: OrionKnowledge;
  rewards: {
    completion: Effects;
    /** Score = base + health*healthWeight + good decisions*goodBonus + discoveries*discoveryBonus - seconds*timePenalty */
    base: number;
    healthWeight: number;
    goodBonus: number;
    discoveryBonus: number;
    timePenalty: number;
  };
  /** Initial objective text. */
  objective: L;
}
