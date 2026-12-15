/**
 * Facility OMEGA in 3D. Metres: X = map x / 20 (east), Z = map y / 20 (south), Y up.
 *
 * Low, half-dark halls that nobody has used for weeks, and behind the last door a shaft three times as high,
 * where ORION hangs. The map is the same as in 2D; this adds the rooms' contents and the light.
 */
import type { Box, Surface } from '../../world3d/level';
import type { Vec3, World3DSpec } from '../../world3d/spec';
import { PX_PER_M } from '../../engine/units';
import cfg from './config';

const M = 1 / PX_PER_M;
export const HALL = 3.8;
export const SHAFT = 17;
const DOOR = 3.1;
/** Inside of the core chamber. */
export const CHAMBER = { x0: 53.3, x1: 77.2, z0: 5.8, z1: 44.2 };
/** Middle of ORION, and the platform below it. */
export const CORE: Vec3 = [67.5, 6.2, 25];
/** One unit of ORION's body in metres. */
export const CORE_SCALE = 2.5;
const DAIS = 3.4;

const block = (m: Surface, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, extra: Partial<Box> = {}): Box => ({
  m,
  size: [x1 - x0, y1 - y0, z1 - z0],
  at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  ...extra,
});
const ghost = { ghost: true };

const boxes: Box[] = [];
/** The core chamber alone, for the final scene. */
export const chamber: Box[] = [];
const barriers: World3DSpec['barriers'] = [];
const boards: NonNullable<World3DSpec['boards']> = [];
const glows: NonNullable<World3DSpec['glows']> = [];
export const chamberGlows: NonNullable<World3DSpec['glows']> = [];

/** A painted wall of the halls. */
const wall = (x0: number, x1: number, z0: number, z1: number) => [
  block('plaster', x0, x1, 0, HALL, z0, z1),
  block('dado', x0 - 0.012, x1 + 0.012, 0, 1.05, z0 - 0.012, z1 + 0.012, ghost),
  block('trim', x0 - 0.03, x1 + 0.03, 0, 0.14, z0 - 0.03, z1 + 0.03, ghost),
  block('paint', x0 - 0.016, x1 + 0.016, 1.05, 1.1, z0 - 0.016, z1 + 0.016, ghost),
];

for (const w of cfg.walls) {
  const [x0, x1, z0, z1] = [w.x * M, (w.x + w.w) * M, w.y * M, (w.y + w.h) * M];
  if (w.id) {
    barriers.push({ id: w.id, while: w.activeWhen, kind: 'blast', box: block('trim', x0 + 0.1, x1 - 0.1, 0, DOOR, z0, z1) });
    // Frame with warning stripes, and the wall above it
    const high = w.id === 'core_door';
    const frame = [
      block(high ? 'hull' : 'plaster', x0, x1, DOOR, high ? SHAFT : HALL, z0, z1),
      ...[z0, z1].map((z) => block('trim', x0 - 0.16, x1 + 0.16, 0, DOOR + 0.2, z - 0.16, z + 0.16)),
      block('trim', x0 - 0.16, x1 + 0.16, DOOR, DOOR + 0.28, z0, z1, ghost),
      ...Array.from({ length: 9 }, (_, i): Box => ({ m: 'scorch', size: [x1 - x0 + 0.34, 0.2, 0.22], at: [(x0 + x1) / 2, DOOR + 0.14, z0 + 0.3 + i * 0.55], rot: [0.7, 0, 0], ghost: true })),
    ];
    (high ? chamber : boxes).push(...frame);
    const lamp = high ? '#ff3a2a' : '#e2a33c';
    for (const s of [-1, 1]) glows.push({ color: lamp, size: [0.06, 0.12, 1.2], at: [s < 0 ? x0 - 0.2 : x1 + 0.2, DOOR + 0.45, (z0 + z1) / 2], ...(s < 0 ? { light: high ? 11 : 6, out: [-0.8, -0.2, 0] as Vec3 } : {}) });
  } else if (w.w === 80) {
    // Reactor pylons: they carry the shaft and glow from inside.
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    chamber.push(
      block('hull', x0 + 0.5, x1 - 0.5, 0, SHAFT, z0 + 0.5, z1 - 0.5), block('trim', x0, x1, 0, 1.1, z0, z1), block('trim', x0 + 0.25, x1 - 0.25, 1.1, 1.5, z0 + 0.25, z1 - 0.25, ghost),
      ...[4.5, 8.5, 12.5].map((y) => block('trim', x0 + 0.3, x1 - 0.3, y, y + 0.5, z0 + 0.3, z1 - 0.3, ghost)),
      ...[-0.55, 0.55].map((o) => block('trim', cx + o - 0.12, cx + o + 0.12, 1.5, SHAFT, z0 + 0.3, z1 - 0.3, ghost)),
    );
    for (const y of [2.9, 6.8, 10.8]) chamberGlows.push({ color: '#ff3a22', size: [0.12, 2.2, 0.06], at: [cx, y, cz + (cz < 25 ? 1.53 : -1.53)] });
  } else if (w.h === 60) {
    // Three rows of cots, all made, none slept in
    boxes.push(block('trim', x0, x1, 0, 0.6, z0, z1, { hidden: true }));
    for (let i = 0; i < 9; i++) {
      const x = x0 + 0.65 + i * 1.22;
      boxes.push(block('trim', x - 0.42, x + 0.42, 0.3, 0.36, z0 + 0.35, z1 - 0.35, ghost), block('lining', x - 0.4, x + 0.4, 0.36, 0.48, z0 + 0.4, z1 - 0.4, ghost), block('paint', x - 0.28, x + 0.28, 0.48, 0.57, z0 + 0.5, z0 + 0.95, ghost), ...[z0 + 0.4, z1 - 0.45].map((z) => block('trim', x - 0.4, x + 0.4, 0, 0.3, z, z + 0.05, ghost)));
    }
  } else if (x0 > 50 && w.w === 16 && x1 < 60) {
    // Between the halls and the shaft: painted on one side, steel on the other
    chamber.push(block('hull', x0 + 0.02, x1, 0, SHAFT, z0, z1));
    boxes.push(...wall(x0 - 0.1, x0 + 0.02, z0, z1));
  } else if (x0 > 70) chamber.push(block('hull', x0, x1, 0, SHAFT, z0, z1));
  else if (w.w > 1000) {
    boxes.push(...wall(x0, 52.5, z0, z1));
    chamber.push(block('hull', 52.5, x1, 0, SHAFT, z0, z1));
  } else {
    boxes.push(...wall(x0, x1, z0, z1));
    if (w.label) boards.push({ text: w.label, at: [x0 + 5, 2.65, z0 < 25 ? z1 + 0.05 : z0 - 0.05], yaw: z0 < 25 ? 0 : Math.PI, width: 4.4 });
  }
}

// ------------------------------------------------------------------- halls
const OUT = { x0: 2, x1: 52.5, z0: 5, z1: 45 };
boxes.push(
  block('floor', OUT.x0, OUT.x1 + 0.8, -1, 0, OUT.z0, OUT.z1),
  block('concrete', OUT.x0 - 0.3, OUT.x1, HALL, HALL + 0.3, OUT.z0 - 0.3, OUT.z1 + 0.3),
  ...[6, 11, 16, 21, 30, 36, 42, 48].map((x) => block('concrete', x - 0.16, x + 0.16, HALL - 0.28, HALL, 5.8, 44.2, ghost)),
  // Cables and pipes run along the ceiling towards the core
  ...[23.2, 23.45, 23.65].map((z, i) => block(i === 1 ? 'scorch' : 'trim', 3, 52.4, HALL - 0.5 - i * 0.04, HALL - 0.4 - i * 0.04, z, z + 0.1, ghost)),
  ...[27.1, 27.35].map((z) => block('trim', 3, 52.4, HALL - 0.46, HALL - 0.34, z, z + 0.12, ghost)),
  // Wall above the openings of the archive and the lab
  ...[[21, 21.8], [29, 29.8]].flatMap(([z0, z1]) => [block('plaster', 35.8, 42.5, 2.8, HALL, z0, z1), block('trim', 35.8, 42.5, 2.74, 2.84, z0 - 0.06, z1 + 0.06, ghost), ...[35.8, 42.5].map((x) => block('trim', x - 0.07, x + 0.07, 0, 2.8, z0 - 0.06, z1 + 0.06, ghost))]),
  // Entry hall: turnstiles and the bags people put down here
  ...[20.6, 22.6, 27.4, 29.4].map((z) => block('trim', 10.5, 11.6, 0, 1, z - 0.12, z + 0.12)), block('trim', 10.6, 11.5, 0.7, 0.76, 20.6, 22.6, ghost), block('trim', 10.6, 11.5, 0.7, 0.76, 27.4, 29.4, ghost),
  // Canteen
  ...[34, 37.5].flatMap((z) => [block('boards', 8.5, 12.5, 0.72, 0.78, z - 0.45, z + 0.45), block('trim', 8.8, 8.9, 0, 0.72, z - 0.3, z + 0.3), block('trim', 12.1, 12.2, 0, 0.72, z - 0.3, z + 0.3), ...[-0.85, 0.85].map((o) => block('boards', 8.7, 12.3, 0.4, 0.46, z + o - 0.15, z + o + 0.15)), ...[9.2, 10.4, 11.6].flatMap((x, i) => [block('paint', x - 0.16, x + 0.16, 0.78, 0.8, z - 0.3, z - 0.02, ghost), block('trim', x + 0.2 + i * 0.03, x + 0.28 + i * 0.03, 0.78, 0.88, z - 0.2, z - 0.12, ghost)])]),
);
/** Suitcases in a line, as if their owners would be back in a minute. */
for (let i = 0; i < 17; i++) {
  const [x, z] = [13.2 + (i % 6) * 0.95 + Math.sin(i * 3) * 0.12, 20.2 + Math.floor(i / 6) * 0.75 + Math.cos(i * 5) * 0.1 - (i > 11 ? -8.2 : 0)];
  const h = 0.42 + (i % 3) * 0.1;
  boxes.push({ m: (['boards', 'scorch', 'dado', 'lining'] as const)[i % 4], size: [0.55, h, 0.24], at: [x, i === 4 || i === 9 ? 0.12 : h / 2, z], rot: i === 4 || i === 9 ? [Math.PI / 2, 0, 0.4] : [0, Math.sin(i * 7) * 0.5, 0], ghost: true });
}

// ----------------------------------------------------------------- archive
for (const x of [29, 33, 45, 49]) {
  boxes.push(block('scorch', x - 0.45, x + 0.45, 0, 2.5, 12, 19), ...Array.from({ length: 7 }, (_, i) => block('trim', x - 0.47, x + 0.47, 0.05, 2.45, 12 + i, 12.04 + i, ghost)));
  for (let i = 0; i < 14; i++) {
    const k = (i * 7 + x * 3) % 11;
    glows.push({ color: k % 4 === 0 ? '#ff4a30' : k % 3 === 0 ? '#e2a33c' : '#4fd1a5', size: [0.015, 0.03, 0.06 + (k % 3) * 0.05], at: [x + (i % 2 ? 0.46 : -0.46), 0.4 + (k % 8) * 0.24, 12.35 + (i >> 1) + (k % 3) * 0.12] });
  }
}
boxes.push(block('boards', 37, 41, 0.74, 0.8, 12.2, 13.4), ...[37.2, 40.7].map((x) => block('trim', x, x + 0.1, 0, 0.74, 12.3, 13.3)));

// --------------------------------------------------------------------- lab
/** Glass cells. Each has a chair, a lamp, and a name that was wiped off. */
for (const [i, x] of [27.6, 30.8, 34, 44.4, 47.6, 50.8].entries()) {
  const [x0, x1, z0, z1] = [x - 1.2, x + 1.2, 32.2, 35];
  boxes.push(
    block('hull', x0, x1, 0, 0.25, z0, z1), block('hull', x0, x1, 2.5, 2.75, z0, z1, ghost), block('trim', x0, x1, 0, 2.6, z0, z1, { hidden: true }),
    ...[x0, x1].flatMap((a) => [z0, z1].map((b) => block('trim', a - 0.05, a + 0.05, 0.25, 2.5, b - 0.05, b + 0.05, ghost))),
    block('trim', x - 0.25, x + 0.25, 0.65, 0.7, 33.4, 33.9, ghost), block('trim', x - 0.25, x + 0.25, 0.7, 1.35, 33.36, 33.41, ghost), block('trim', x - 0.04, x + 0.04, 0.25, 0.65, 33.6, 33.68, ghost),
    { m: 'paint', size: [0.5, 0.16, 0.02], at: [x, 2.62, z1 + 0.01], ghost: true },
  );
  glows.push({ color: i === 2 ? '#ff3a22' : '#8fc6d4', size: [1.3, 0.04, 0.3], at: [x, 2.47, 33.6], ...(i === 1 || i === 4 || i === 2 ? { light: 5, out: [0, -0.6, 0.9] as Vec3 } : {}) });
}
boxes.push(...[36.8, 40.2].flatMap((x) => [block('trim', x - 0.9, x + 0.9, 0.8, 0.88, 36.4, 37.4), block('trim', x - 0.1, x + 0.1, 0, 0.8, 36.8, 37), block('glass', x - 0.35, x + 0.35, 0.88, 1.35, 36.8, 36.86, ghost)]));

// ----------------------------------------------------------------- chamber
const C = CHAMBER;
chamber.push(
  block('concrete', 52.5, 78, -1, 0, 5, 45),
  block('concrete', 52.2, 78.3, SHAFT, SHAFT + 0.4, 4.7, 45.3),
  // Ribs up the walls, and two galleries nobody stands on
  ...[9, 16, 34, 41].flatMap((z) => [block('trim', C.x1 - 0.35, C.x1, 0, SHAFT, z - 0.25, z + 0.25, ghost), block('trim', C.x0, C.x0 + 0.3, 0, SHAFT, z - 0.25, z + 0.25, ghost)]),
  ...[58, 66, 74].flatMap((x) => [block('trim', x - 0.25, x + 0.25, 0, SHAFT, C.z0, C.z0 + 0.35, ghost), block('trim', x - 0.25, x + 0.25, 0, SHAFT, C.z1 - 0.35, C.z1, ghost)]),
  ...[6.2, 11.4].flatMap((y) => [
    block('trim', C.x0, C.x1, y, y + 0.14, C.z0, C.z0 + 1.3, ghost), block('trim', C.x0, C.x1, y, y + 0.14, C.z1 - 1.3, C.z1, ghost), block('trim', C.x1 - 1.3, C.x1, y, y + 0.14, C.z0, C.z1, ghost),
    block('trim', C.x0, C.x1, y + 1, y + 1.05, C.z0 + 1.26, C.z0 + 1.3, ghost), block('trim', C.x0, C.x1, y + 1, y + 1.05, C.z1 - 1.3, C.z1 - 1.26, ghost), block('trim', C.x1 - 1.3, C.x1 - 1.26, y + 1, y + 1.05, C.z0, C.z1, ghost),
  ]),
  // The platform: three steps no one is meant to climb
  ...[[DAIS, 0.35], [DAIS - 0.7, 0.7], [DAIS - 1.4, 1.05]].map(([r, y]) => block('hull', CORE[0] - r, CORE[0] + r, y - 0.35, y, CORE[2] - r, CORE[2] + r)),
  ...[0.4, 1.2].map((o): Box => ({ m: 'trim', size: [DAIS * 1.5, 0.03, 0.1], at: [CORE[0], 1.07, CORE[2]], rot: [0, o * 2, 0], ghost: true })),
  block('trim', CORE[0] - DAIS, CORE[0] + DAIS, 0, 5, CORE[2] - DAIS, CORE[2] + DAIS, { hidden: true }),
  // Cables on the floor, all leading to it
  ...[-9, -6.5, -4.2, 4.6, 7, 9.4].map((z, i): Box => ({ m: 'scorch', size: [10, 0.09, 0.14 + (i % 2) * 0.08], at: [CORE[0] - 6.4, 0.05, CORE[2] + z * 0.72], rot: [0, (z / 9.4) * 0.62, 0], ghost: true })),
);
// Card reader beside the last door
boxes.push(block('scorch', 52.15, 52.36, 1.05, 1.6, 21.6, 21.95, ghost), block('trim', 52.08, 52.16, 1.16, 1.2, 21.64, 21.91, ghost));
glows.push({ color: '#ff3a22', size: [0.02, 0.06, 0.2], at: [52.14, 1.46, 21.78] });
// A line of red light in the floor, from the entrance to the core
for (let x = 13.5; x < 50; x += 3) glows.push({ color: '#c2281a', size: [1.1, 0.012, 0.05], at: [x, 0.008, 26.6] });
for (let x = 54.6; x < 62; x += 1.6) for (const z of [23.3, 26.7]) chamberGlows.push({ color: '#ff3a22', size: [0.7, 0.014, 0.06], at: [x, 0.01, z] });
for (const s of [-1, 1]) chamberGlows.push({ color: '#ff3a22', size: [DAIS * 2, 0.05, 0.03], at: [CORE[0], 0.3, CORE[2] + s * (DAIS + 0.01)] }, { color: '#ff3a22', size: [0.03, 0.05, DAIS * 2], at: [CORE[0] + s * (DAIS + 0.01), 0.3, CORE[2]] });
// Cold light from far above
chamberGlows.push({ color: '#9fc4d6', size: [3, 0.06, 0.5], at: [58.5, SHAFT - 0.1, 14], light: 60, out: [0, -3, 0] }, { color: '#9fc4d6', size: [3, 0.06, 0.5], at: [58.5, SHAFT - 0.1, 36], light: 60, out: [0, -3, 0] });

/** ORION's eyes in the halls. They follow the player. */
export const WATCHERS: Vec3[] = [[3.1, 3.2, 9], [13, 3.3, 44], [24.7, 3.1, 20], [24.7, 3.1, 30.5], [26.2, 3.2, 28.6], [39, 3.3, 6.1], [39, 3.3, 43.9], [52.3, 3.35, 20.8], [52.3, 3.35, 29.4]];

const moved = (id: string, x: number, z: number): Vec3 => {
  const o = cfg.objects.find((b) => b.id === id)!;
  return [x - o.x * M, 0, z - o.y * M];
};

const spec: World3DSpec = {
  cfg,
  // Into the hall, towards the inner doors.
  yaw: -Math.PI / 2,
  mood: { fog: '#07090b', fogNear: 7, fogFar: 62, sun: '#8fb3c4', sunPower: 0.05, sky: 0.02, ambient: 0.2 },
  surface: () => 0,
  rules: { timePenalty: 0.3, clock: 1.2 },
  boxes: [...boxes, ...chamber],
  skyline: [],
  barriers,
  props: [
    { model: 'steel_frame_shelves_03', at: [4, 0.01, 44], yaw: Math.PI }, { model: 'steel_frame_shelves_03', at: [20.5, 0.01, 6.3], yaw: 0 },
    { model: 'barrel_01', at: [55, 0.05, 8], yaw: 0, dynamic: true }, { model: 'barrel_01', at: [55.8, 0.05, 8.6], yaw: 1, dynamic: true }, { model: 'barrel_01', at: [55.2, 0.05, 41.8], yaw: 2, dynamic: true },
  ],
  rocks: [],
  trees: [],
  scatter: { grass: [], chips: [[3, 24, 7, 43], [27, 52, 22.5, 28.5]] },
  views: {
    broadcast: { yaw: 0.6 },
    containment: { yaw: Math.PI },
    directive: { off: moved('directive', 47, 9) },
    charter: { off: moved('charter', 31, 9) },
    keycard: { look: 'desk', off: moved('keycard', 46.6, 41.6) },
    iyer: { off: moved('iyer', 44.4, 41.4), yaw: 0.5 },
    core_lock: { look: 'none', off: moved('core_lock', 51.9, 24.4) },
    core: { look: 'console', yaw: -Math.PI / 2, off: moved('core', CORE[0] - DAIS - 1.1, CORE[2]) },
  },
  boards,
  glows: [...glows, ...chamberGlows],
  lights: [[6.5, 13], [14, 13], [20.5, 13], [6.5, 25], [14, 25], [20.5, 25], [6.5, 36], [14, 36], [20.5, 36], [31, 25.4], [39, 25.4], [47, 25.4], [31, 15], [39, 10], [47, 15], [30, 39.5], [39, 39.5], [47.5, 39.5]].map(([x, z]) => [x, HALL - 0.45, z]),
  roof: { height: HALL, over: () => false },
};
export default spec;
