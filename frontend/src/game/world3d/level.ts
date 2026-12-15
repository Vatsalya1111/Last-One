/**
 * The test street, as data. Units are metres; the road runs along Z and the player starts at the
 * south end looking north (-Z). Boxes are drawn merged per material and get one collider each.
 */
export type Surface = 'asphalt' | 'brick' | 'concrete' | 'mud' | 'glass' | 'trim' | 'paint' | 'boards' | 'rock' | 'planks' | 'floor' | 'plaster' | 'dado' | 'hull' | 'scorch' | 'lining';

export interface Box {
  m: Surface;
  /** Width (x), height (y), depth (z). */
  size: [number, number, number];
  /** Centre of the box. */
  at: [number, number, number];
  rot?: [number, number, number];
  /** Drawn, but without a collider. */
  ghost?: boolean;
  /** Collider only, not drawn. */
  hidden?: boolean;
}
export interface Prop {
  model: 'covered_car' | 'concrete_road_barrier' | 'street_lamp_01' | 'barrel_01' | 'steel_frame_shelves_03' | 'rock_face_01';
  at: [number, number, number];
  yaw: number;
  /** Physical objects the player can push. */
  dynamic?: boolean;
  scale?: number;
  /** Drawn, but without a collider. */
  ghost?: boolean;
}

export const SPAWN: [number, number, number] = [1.5, 0.1, 30];
/** The player is put back at the start below this height. */
export const FALL_LIMIT = -8;

export interface Building {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  m: 'brick' | 'concrete';
  /** Sides with windows. */
  faces: ('n' | 's' | 'e' | 'w')[];
  /** Height of the ground at its walls, and how far the walls reach below it on a slope. */
  base?: number;
  dig?: number;
  /** No ground-floor windows here: side, and distance along it from the middle. */
  door?: { face: 's'; at: number };
  ghost?: boolean;
}

const BUILDINGS: Building[] = [
  { x: -15, z: 22, w: 14, d: 16, h: 10.5, m: 'brick', faces: ['e', 's', 'n'] },
  { x: -15.5, z: -22, w: 15, d: 20, h: 14, m: 'concrete', faces: ['e', 's', 'n'] },
  { x: 15.5, z: -26, w: 15, d: 14, h: 17.5, m: 'brick', faces: ['w', 's', 'n'] },
  { x: 15.5, z: 25, w: 15, d: 18, h: 14, m: 'concrete', faces: ['w', 's', 'n'] },
];
/** The building with the outside stairs. Its roof is the test goal. */
export const ROOF = { x: 15, z: -1, w: 12, d: 12, h: 4.2 };

/** Window openings on one side of a building: a frame, dark glass and a sill. */
function windows(b: Building, face: Building['faces'][number]): Box[] {
  const out: Box[] = [];
  const along = face === 'e' || face === 'w' ? b.d : b.w;
  const cols = Math.floor((along - 1.5) / 2.6);
  const rows = Math.floor((b.h - 1.2) / 3.4);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const u = (c - (cols - 1) / 2) * 2.6;
      const y = (b.base ?? 0) + 1.9 + r * 3.4;
      if (r === 0 && b.door?.face === face && Math.abs(u - b.door.at) < 1.9) continue;
      const put = (m: Surface, w: number, h: number, out1: number, dy = 0): Box => {
        const side = face === 'e' || face === 'w';
        const sign = face === 'e' || face === 's' ? 1 : -1;
        const depth = 0.12;
        return side
          ? { m, size: [depth, h, w], at: [b.x + sign * (b.w / 2 + out1), y + dy, b.z + u], ghost: true }
          : { m, size: [w, h, depth], at: [b.x + u, y + dy, b.z + sign * (b.d / 2 + out1)], ghost: true };
      };
      out.push(put('trim', 1.5, 1.9, -0.02), put('glass', 1.26, 1.66, -0.005), put('trim', 1.7, 0.1, 0.08, -0.98));
      // Every fourth or so is boarded up; the rest have a centre bar. Fixed pattern, so it never changes between visits.
      const kind = (r * 7 + c * 5 + Math.abs(Math.round(b.x + b.z))) % 4;
      if (kind === 0) out.push(put('boards', 1.5, 0.3, 0.03, 0.55), put('boards', 1.56, 0.28, 0.035, 0.08), put('boards', 1.46, 0.32, 0.03, -0.45));
      else out.push(put('trim', 0.07, 1.66, 0.005));
    }
  return out;
}

export function building(b: Building): Box[] {
  const base = b.base ?? 0;
  const dig = b.dig ?? 0;
  return [
    { m: b.m, size: [b.w, b.h + dig, b.d], at: [b.x, base + (b.h - dig) / 2, b.z], ghost: b.ghost },
    // Parapet and plinth break up the box silhouette.
    { m: 'trim', size: [b.w + 0.4, 0.5, b.d + 0.4], at: [b.x, base + b.h + 0.05, b.z], ghost: true },
    { m: 'trim', size: [b.w + 0.16, 0.7 + dig, b.d + 0.16], at: [b.x, base + (0.7 - dig) / 2, b.z], ghost: true },
    ...b.faces.flatMap((f) => windows(b, f)),
  ];
}

/** The low beam in the ruins: 1.35 m of headroom, so the player has to crouch. */
export const BEAM = { x: -6.9, z: -0.1 };

const STAIR = { steps: 20, depth: 0.3, width: 1.6, south: ROOF.z + 5.4 };
const STAIR_X = ROOF.x - ROOF.w / 2 - STAIR.width / 2;
const STAIR_TOP = STAIR.south - STAIR.steps * STAIR.depth;

/** Climbs north along the west wall. The player walks on a hidden ramp: smoother, and stepping up stair by stair gets stuck. */
function stairs(): Box[] {
  const rise = ROOF.h / STAIR.steps;
  const run = STAIR.steps * STAIR.depth;
  const angle = Math.atan2(ROOF.h, run);
  const length = Math.hypot(run, ROOF.h);
  const thick = 0.4;
  const lift = rise * 0.6;
  return [
    ...Array.from({ length: STAIR.steps }, (_, i): Box => {
      const h = rise * (i + 1);
      return { m: 'concrete', size: [STAIR.width, h, STAIR.depth], at: [STAIR_X, h / 2, STAIR.south - (i + 0.5) * STAIR.depth], ghost: true };
    }),
    {
      m: 'concrete',
      size: [STAIR.width, thick, length],
      at: [STAIR_X, ROOF.h / 2 + lift - (Math.cos(angle) * thick) / 2, STAIR.south - run / 2 - (Math.sin(angle) * thick) / 2],
      rot: [angle, 0, 0],
      hidden: true,
    },
  ];
}

function roofBuilding(): Box[] {
  const { x, z, w, d, h } = ROOF;
  const wall = (size: Box['size'], at: Box['at']): Box => ({ m: 'concrete', size, at });
  const west = x - w / 2 + 0.1;
  // Parapet with a gap where the stairs arrive.
  const gapS = STAIR_TOP;
  const gapN = STAIR_TOP - 1.5;
  return [
    { m: 'brick', size: [w, h, d], at: [x, h / 2, z] },
    wall([STAIR.width, h, 1.7], [STAIR_X, h / 2, STAIR_TOP - 0.85]),
    wall([w, 0.9, 0.2], [x, h + 0.45, z - d / 2 + 0.1]),
    wall([w, 0.9, 0.2], [x, h + 0.45, z + d / 2 - 0.1]),
    wall([0.2, 0.9, d], [x + w / 2 - 0.1, h + 0.45, z]),
    wall([0.2, 0.9, z + d / 2 - gapS], [west, h + 0.45, (z + d / 2 + gapS) / 2]),
    wall([0.2, 0.9, gapN - (z - d / 2)], [west, h + 0.45, (gapN + z - d / 2) / 2]),
    // Stairwell hut and a vent.
    wall([3, 2.4, 3], [x + 3, h + 1.2, z - 3.2]),
    { m: 'trim', size: [1.4, 0.8, 1], at: [x - 1, h + 0.4, z + 2.5] },
    ...windows({ x, z, w, d, h: 4.2, m: 'brick', faces: ['s'] }, 's'),
  ];
}

/** Ruined wall with a doorway, a low beam to crouch under and a fallen slab to walk up. */
const ruins: Box[] = [
  { m: 'brick', size: [0.4, 3.2, 5], at: [-9, 1.6, 6.5] },
  { m: 'brick', size: [0.4, 1.4, 2.5], at: [-9, 0.7, 2] },
  { m: 'brick', size: [0.4, 0.7, 3], at: [-9, 0.35, -2.5] },
  { m: 'brick', size: [6, 2.6, 0.4], at: [-12.2, 1.3, 9] },
  { m: 'brick', size: [5, 1.8, 0.4], at: [-13, 0.9, -6] },
  { m: 'concrete', size: [0.5, 2.6, 0.5], at: [-6.9, 1.3, 1.1] },
  { m: 'concrete', size: [0.5, 2.6, 0.5], at: [-6.9, 1.3, -1.3] },
  { m: 'concrete', size: [0.7, 1.25, 1.9], at: [BEAM.x, 2.115, BEAM.z] },
  // Ramp up to a ledge.
  { m: 'concrete', size: [2.6, 0.3, 6.2], at: [-14.2, 0.95, 3], rot: [0.36, 0, 0.03] },
  { m: 'concrete', size: [3.4, 2, 2], at: [-14.2, 1, -0.9] },
  { m: 'concrete', size: [1.6, 0.5, 1.1], at: [-11.2, 0.25, 1.5], rot: [0, 0.6, 0.12] },
  { m: 'concrete', size: [1.1, 0.4, 0.8], at: [-11.8, 0.2, -2.4], rot: [0.1, -0.4, 0] },
];

const ground: Box[] = [
  { m: 'asphalt', size: [10, 1, 90], at: [0, -0.5, 0] },
  // Pavements: a 14 cm kerb.
  { m: 'concrete', size: [3, 1, 90], at: [-6.5, -0.36, 0] },
  { m: 'concrete', size: [3, 1, 90], at: [6.5, -0.36, 0] },
  { m: 'mud', size: [30, 1, 90], at: [-23, -0.4, 0] },
  { m: 'mud', size: [30, 1, 90], at: [23, -0.4, 0] },
];

const markings: Box[] = Array.from({ length: 17 }, (_, i) => ({ m: 'paint', size: [0.14, 0.02, 2.2], at: [0, -0.004, 40 - i * 5], ghost: true }));

/** Road blocks at both ends, and backs of the lots, so the player can't leave the street. */
const limits: Box[] = [
  { m: 'concrete', size: [16, 5, 1.2], at: [0, 2.5, -44.4] },
  { m: 'concrete', size: [16, 5, 1.2], at: [0, 2.5, 44.4] },
  { m: 'brick', size: [1, 4, 90], at: [-24, 2, 0] },
  { m: 'brick', size: [1, 4, 90], at: [24, 2, 0] },
  { m: 'brick', size: [17, 4, 1], at: [-16, 2, -44.4] },
  { m: 'brick', size: [17, 4, 1], at: [16, 2, -44.4] },
  { m: 'brick', size: [17, 4, 1], at: [-16, 2, 44.4] },
  { m: 'brick', size: [17, 4, 1], at: [16, 2, 44.4] },
];

/** City silhouettes in the fog. */
const skyline: Box[] = [
  [-34, -62, 18, 34], [-12, -72, 16, 46], [12, -66, 17, 30], [34, -74, 20, 52], [-46, -30, 18, 28], [46, -34, 18, 36],
  [-48, 8, 20, 40], [47, 6, 18, 26], [-36, 60, 18, 30], [0, 70, 22, 38], [36, 62, 18, 44],
].map(([x, z, w, h]): Box => ({ m: 'concrete', size: [w, h, w], at: [x, h / 2 - 1, z], ghost: true }));

export const BOXES: Box[] = [...ground, ...markings, ...limits, ...BUILDINGS.flatMap(building), ...roofBuilding(), ...stairs(), ...ruins];
export const SKYLINE = skyline;

export const PROPS: Prop[] = [
  { model: 'covered_car', at: [-3.2, 0, 19], yaw: 0.08 },
  { model: 'covered_car', at: [2.6, 0, 8], yaw: 2.7 },
  { model: 'covered_car', at: [-2.4, 0, -12], yaw: -0.5 },
  { model: 'covered_car', at: [3.3, 0, -24], yaw: 3.2 },
  { model: 'concrete_road_barrier', at: [-3.4, 0, -33], yaw: 0.1 },
  { model: 'concrete_road_barrier', at: [-1.5, 0, -33.4], yaw: -0.05 },
  { model: 'concrete_road_barrier', at: [1.3, 0, -33], yaw: 0.2 },
  { model: 'concrete_road_barrier', at: [3.5, 0, -33.8], yaw: -0.2 },
  { model: 'concrete_road_barrier', at: [-0.4, 0, 14], yaw: 0.35 },
  ...[34, 14, -6, -26].flatMap((z): Prop[] => [
    { model: 'street_lamp_01', at: [-5.4, 0.14, z], yaw: 0 },
    { model: 'street_lamp_01', at: [5.4, 0.14, z - 9], yaw: Math.PI },
  ]),
  { model: 'barrel_01', at: [6.6, 0.16, 12], yaw: 0, dynamic: true },
  { model: 'barrel_01', at: [7.3, 0.16, 12.4], yaw: 1, dynamic: true },
  { model: 'barrel_01', at: [6.9, 0.16, 13.1], yaw: 2, dynamic: true },
  { model: 'barrel_01', at: [0.6, 0.02, 23], yaw: 0.4, dynamic: true },
];

/** Supply crates the player can search. */
export const CRATES: { id: string; at: [number, number, number]; yaw: number }[] = [
  { id: 'street', at: [6.8, 0.14, 19], yaw: 0.3 },
  { id: 'ruins', at: [-14.2, 2, -0.9], yaw: 1.4 },
  { id: 'roof', at: [ROOF.x - 2.5, ROOF.h, ROOF.z - 3], yaw: -0.5 },
];

export const ROCKS: { at: [number, number, number]; yaw: number; scale: number; n: number }[] = [
  { at: [-12.5, 0.05, -9.2], yaw: 0.4, scale: 1, n: 0 },
  { at: [-20, 0, 2], yaw: 2, scale: 1.2, n: 1 },
  { at: [-20.5, 0, -6], yaw: 1, scale: 1, n: 2 },
  { at: [12, 0, 11], yaw: 3, scale: 1, n: 3 },
  { at: [21.5, 0, 10], yaw: 5, scale: 1.2, n: 4 },
];

export const TREES: { at: [number, number, number]; scale: number; seed: number }[] = [
  { at: [-18.5, 0.1, 8], scale: 1.1, seed: 1 },
  { at: [-17, 0.1, -8.5], scale: 0.9, seed: 2 },
  { at: [11, 0.1, 8.5], scale: 1, seed: 3 },
  { at: [10, 0.1, -13], scale: 1.2, seed: 4 },
  { at: [-21, 0.1, 35], scale: 1.2, seed: 5 },
];

export const PUDDLES = [[2.8, 25, 1.6], [-2, 27, 1.1], [-1.2, 4, 2], [3.4, -3, 1.3], [-3.6, -4.5, 1.2], [0.8, -18, 2.1], [-3, -27, 1.5], [3, 35, 1.3], [-11, -11.5, 1.4], [10.5, 13.5, 1.3]];
export const SCATTER = { grass: [[-23, -8.2, -43, 43], [8.2, 23, -43, 43]], chips: [[-12, -5.2, -43, 43], [5.2, 12, -43, 43]] };
export const streetHeight = (x: number) => (Math.abs(x) < 8 ? 0.14 : 0.1);
