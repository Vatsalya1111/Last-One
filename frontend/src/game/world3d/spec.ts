import type { Condition, MapObject, ScenarioConfig, Sprite } from '../engine/types';
import type { WorldRules } from '../engine/DisasterEngine';
import type { L } from '../../locales/i18n';
import type { Box, Prop } from './level';
import type { Terrain } from './terrain';
import { PX_PER_M } from '../engine/units';

export type Vec3 = [number, number, number];

/** A wall that only exists while its condition holds, such as a gate. */
export interface Barrier {
  id: string;
  while?: Condition;
  box: Box;
  kind: 'gate' | 'hatch' | 'rubble' | 'blast';
}

/** Light and air of a place. */
export interface Mood {
  fog: string;
  fogNear: number;
  /** Where the fog hides everything; the graphics preset can only make it shorter. */
  fogFar?: number;
  sun: string;
  sunPower: number;
  /** Brightness of the sky picture and of its light on the scene. */
  sky: number;
  ambient: number;
}

/** Changes to how one of the scenario's objects stands in the 3D world. */
export interface View {
  /** Radians; 0 faces south. */
  yaw?: number;
  /** Moves it in metres, for example up against a wall. */
  off?: Vec3;
  /** 'none' when the scenery already shows it. */
  look?: Sprite | 'mast' | 'note' | 'kit' | 'none';
}

/**
 * How one scenario looks in 3D. The scenario config stays the source of truth for positions;
 * this adds what a flat map can't say: heights, materials and scenery. No three.js here.
 */
export interface World3DSpec {
  cfg: Pick<ScenarioConfig, 'world'>;
  /** Where the camera looks at the start, radians; 0 is north. */
  yaw: number;
  mood: Mood;
  /** Walkable height in metres at a map position (pixels). */
  surface: (x: number, y: number) => number;
  /** Height of the water or mud in metres, at a place in metres, for a hazard level of 0 to 100. */
  water?: (hazard: number, x: number, z: number) => number;
  rules: Pick<WorldRules, 'rate' | 'timePenalty' | 'drain' | 'deep' | 'clock'>;
  terrain?: Terrain;
  /** How worn the ground is, 0 to 1, in metres. */
  worn?: (x: number, z: number) => number;
  boxes: Box[];
  skyline: Box[];
  barriers: Barrier[];
  props: Prop[];
  rocks: { at: Vec3; yaw: number; scale: number; n: number }[];
  trees: { at: Vec3; scale: number; seed: number }[];
  /** Conifers; those inside the map block the way. */
  pines?: { at: Vec3; scale: number; solid: boolean }[];
  /** Ground covered with grass and rubble: x0, x1, z0, z1 in metres. */
  scatter: { grass: number[][]; chips: number[][] };
  /** Changes to objects, by id. */
  views?: Record<string, View>;
  /** Name boards. Without this, labelled buildings get one on their south side. */
  boards?: { text: L; at: Vec3; yaw?: number; width?: number }[];
  /** Small lamps; `light` also lights the surroundings, from `out` metres beside the lamp. */
  glows?: { color: string; size: Vec3; at: Vec3; light?: number; out?: Vec3 }[];
  /** Ceiling lights. */
  lights?: Vec3[];
  /** Ceiling height, and whether a place (metres) has something above it that can fall. */
  roof?: { height: number; over: (x: number, z: number) => boolean };
  /** Nearest interior wall to brace against, in map pixels. */
  brace?: (x: number, y: number) => { x: number; y: number };
  /** Where each passage leads, in metres, and the flag that holds while the player is inside. */
  passages?: Record<string, { to: Vec3; yaw: number; enter?: string; leave?: string }>;
  /** For a place (metres) inside a room: where that room is on the map. Null outdoors. */
  indoors?: (x: number, z: number) => { x: number; y: number } | null;
  /** Holes the player can fall into, once the ground has opened. */
  pits?: { id: string; box: Box; while: Condition; out: (z: number) => Vec3 }[];
}

/** Where an object stands, in metres. */
export function placeOf(spec: Pick<World3DSpec, 'surface' | 'views'>, o: Pick<MapObject, 'id' | 'x' | 'y'>): Vec3 {
  const [dx, dy, dz] = spec.views?.[o.id]?.off ?? [0, 0, 0];
  const [x, z] = [o.x / PX_PER_M + dx, o.y / PX_PER_M + dz];
  return [x, spec.surface(x * PX_PER_M, z * PX_PER_M) + dy, z];
}
