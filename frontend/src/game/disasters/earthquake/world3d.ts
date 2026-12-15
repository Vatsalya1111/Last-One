/**
 * Seismic Research Station 4 and its courtyard in 3D. Metres: X = map x / 20, Z = map y / 20, Y up.
 *
 * Everything stands on one level. The station has a real roof, so ceiling pieces only fall where there
 * is a ceiling (or a wall next to you), and the open courtyard is as safe as the advice says it is.
 */
import type { Box, Prop, Surface } from '../../world3d/level';
import { building } from '../../world3d/level';
import type { World3DSpec } from '../../world3d/spec';
import { PX_PER_M } from '../../engine/units';
import cfg from './config';

const M = 1 / PX_PER_M;
const W = cfg.world.w * M;
const D = cfg.world.h * M;
export const CEILING = 3.4;
/** Inside of the station. */
const IN = { x0: 2.8, x1: 61.7, z0: 5.8, z1: 44.2 };
const OUT = { x0: 2, x1: 62.5, z0: 5, z1: 45 };
const PIT = 2.6;

const block = (m: Surface, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, extra: Partial<Box> = {}): Box => ({
  m,
  size: [x1 - x0, y1 - y0, z1 - z0],
  at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  ...extra,
});

const boxes: Box[] = [];
const barriers: World3DSpec['barriers'] = [];
const boards: World3DSpec['boards'] = [];

/** The row of windows in the lab's north wall. */
const glass = cfg.walls.find((w) => w.style === 'glass')!;
export const WINDOWS = { x0: glass.x * M, x1: (glass.x + glass.w) * M, z: 5.4, y0: 0.95, y1: 2.5, panes: 9 };

for (const w of cfg.walls) {
  const [x0, x1, z0, z1] = [w.x * M, (w.x + w.w) * M, w.y * M, (w.y + w.h) * M];
  if (w.style === 'building') {
    boxes.push(...building({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h: 4.4, m: 'brick', faces: ['w', 'n', 's'] }));
    boards.push({ text: w.label!, at: [x0 - 0.12, 3.1, (z0 + z1) / 2], yaw: -Math.PI / 2 });
  } else if (w.id) {
    barriers.push({ id: w.id, while: w.activeWhen, kind: 'rubble', box: block('concrete', x0 - 0.5, x1 + 0.3, 0, 2.5, z0, z1) });
  } else if (w.style === 'rubble') {
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    boxes.push(
      block('concrete', x0, x1, 0, 1.5, z0, z1, { hidden: true }),
      { m: 'concrete', size: [4.2, 0.3, 2.6], at: [cx - 1.6, 0.85, cz], rot: [0.12, 0.1, 0.24], ghost: true },
      { m: 'concrete', size: [3.4, 0.3, 2.4], at: [cx + 2, 1.05, cz + 0.1], rot: [-0.2, -0.2, -0.3], ghost: true },
      { m: 'concrete', size: [1.5, 0.9, 1.4], at: [cx + 0.2, 0.45, cz - 0.4], rot: [0.2, 0.5, 0.1], ghost: true },
      { m: 'plaster', size: [2, 0.2, 1.5], at: [cx - 3, 0.5, cz + 0.6], rot: [0.5, 0.4, 0.2], ghost: true },
      { m: 'trim', size: [5.5, 0.12, 0.12], at: [cx, 1.5, cz], rot: [0, 0.35, 0.16], ghost: true },
      { m: 'trim', size: [3.5, 0.1, 0.1], at: [cx + 1.5, 1.3, cz - 0.7], rot: [0.2, -0.5, -0.3], ghost: true },
    );
  } else if (w.style === 'wall') {
    if (w.w === 1210 && z0 < D / 2) {
      // North wall with the window opening. The hidden box keeps players from climbing through broken panes.
      boxes.push(
        block('plaster', x0, WINDOWS.x0, 0, CEILING, z0, z1),
        block('plaster', WINDOWS.x1, x1, 0, CEILING, z0, z1),
        block('plaster', WINDOWS.x0, WINDOWS.x1, 0, WINDOWS.y0, z0, z1),
        block('plaster', WINDOWS.x0, WINDOWS.x1, WINDOWS.y1, CEILING, z0, z1),
        block('trim', WINDOWS.x0, WINDOWS.x1, WINDOWS.y0, WINDOWS.y1, z0, z1, { hidden: true }),
        block('trim', WINDOWS.x0, WINDOWS.x1, WINDOWS.y0 - 0.06, WINDOWS.y0 + 0.02, z0 - 0.08, z1 + 0.1, { ghost: true }),
        block('trim', WINDOWS.x0, WINDOWS.x1, WINDOWS.y1 - 0.06, WINDOWS.y1, z0 + 0.3, z0 + 0.5, { ghost: true }),
        ...Array.from({ length: WINDOWS.panes + 1 }, (_, i) => {
          const x = WINDOWS.x0 + ((WINDOWS.x1 - WINDOWS.x0) * i) / WINDOWS.panes;
          return block('trim', x - 0.05, x + 0.05, WINDOWS.y0, WINDOWS.y1, z0 + 0.3, z0 + 0.5, { ghost: true });
        }),
      );
    } else boxes.push(block('plaster', x0, x1, 0, CEILING, z0, z1));
    // Painted lower half and skirting.
    boxes.push(block('dado', x0 - 0.012, x1 + 0.012, 0, 0.93, z0 - 0.012, z1 + 0.012, { ghost: true }), block('trim', x0 - 0.03, x1 + 0.03, 0, 0.14, z0 - 0.03, z1 + 0.03, { ghost: true }));
  }
}

// ---------------------------------------------------------------- station
/** The radio mast came down through the roof here. */
const HOLE = { x0: 48.2, x1: 52, z0: 8, z1: 12 };
const roof = (x0: number, x1: number, z0: number, z1: number) => block('concrete', x0, x1, CEILING, CEILING + 0.3, z0, z1);
boxes.push(
  roof(OUT.x0 - 0.3, HOLE.x0, OUT.z0 - 0.3, OUT.z1 + 0.3), roof(HOLE.x1, OUT.x1 + 0.3, OUT.z0 - 0.3, OUT.z1 + 0.3),
  roof(HOLE.x0, HOLE.x1, OUT.z0 - 0.3, HOLE.z0), roof(HOLE.x0, HOLE.x1, HOLE.z1, OUT.z1 + 0.3),
  { m: 'concrete', size: [1.6, 0.25, 2.4], at: [HOLE.x0 + 0.5, CEILING - 0.35, 10], rot: [0, 0, -0.5], ghost: true },
  { m: 'trim', size: [0.05, 0.05, 2.2], at: [HOLE.x1 - 0.4, CEILING - 0.2, 10.6], rot: [0.5, 0.3, 0], ghost: true },
  // Parapet
  block('trim', OUT.x0 - 0.4, OUT.x1 + 0.4, CEILING + 0.2, CEILING + 0.7, OUT.z0 - 0.4, OUT.z0, { ghost: true }), block('trim', OUT.x0 - 0.4, OUT.x1 + 0.4, CEILING + 0.2, CEILING + 0.7, OUT.z1, OUT.z1 + 0.4, { ghost: true }),
  block('trim', OUT.x1, OUT.x1 + 0.4, CEILING + 0.2, CEILING + 0.7, OUT.z0, OUT.z1, { ghost: true }),
  // Floor, and the beams that carry the roof
  block('floor', OUT.x0, OUT.x1, -1, 0, OUT.z0, OUT.z1),
  ...[9, 15.5, 28, 35, 49, 55.5].map((x) => block('concrete', x - 0.18, x + 0.18, CEILING - 0.32, CEILING, IN.z0, IN.z1, { ghost: true })),
  ...[[IN.x0, 21], [21.8, 42], [42.8, IN.x1]].flatMap(([a, b]) => [
    // Pipes along the north side
    block('trim', a, b, CEILING - 0.55, CEILING - 0.43, 8.3, 8.42, { ghost: true }),
    block('trim', a, b, CEILING - 0.7, CEILING - 0.62, 8.6, 8.68, { ghost: true }),
  ]),
  // Columns
  ...[[9, 22], [9, 33], [28, 27], [35, 27], [55.5, 22], [55.5, 35]].flatMap(([x, z]) => [
    block('concrete', x - 0.25, x + 0.25, 0, CEILING, z - 0.25, z + 0.25),
    block('paint', x - 0.26, x + 0.26, 0, 0.9, z - 0.26, z + 0.26, { ghost: true }),
  ]),
  // Door openings in the partitions and the east wall: frame and lintel
  ...[[21, 21.8, 20.8, 28], [42, 42.8, 17.8, 23], [61.7, 62.5, 23, 27]].flatMap(([x0, x1, z0, z1]) => [
    block('plaster', x0, x1, 2.6, CEILING, z0, z1),
    block('trim', x0 - 0.04, x1 + 0.04, 0, 2.64, z0 - 0.08, z0 + 0.06, { ghost: true }),
    block('trim', x0 - 0.04, x1 + 0.04, 0, 2.64, z1 - 0.06, z1 + 0.08, { ghost: true }),
    block('trim', x0 - 0.04, x1 + 0.04, 2.56, 2.68, z0, z1, { ghost: true }),
  ]),
  // Lobby: benches, notice wall
  ...[14, 18].flatMap((z) => [block('boards', 3.3, 3.8, 0.4, 0.47, z - 1, z + 1), block('trim', 3.35, 3.75, 0, 0.4, z - 0.9, z - 0.8), block('trim', 3.35, 3.75, 0, 0.4, z + 0.8, z + 0.9)]),
  block('boards', 13, 17, 1, 2.2, 44.1, 44.2, { ghost: true }),
  ...[13.4, 14.2, 15.3, 16.1].map((x, i) => block('paint', x, x + 0.5, 1.2 + (i % 2) * 0.3, 1.75 + (i % 2) * 0.3, 44.07, 44.1, { ghost: true })),
  // Lab: data racks along the west partition, low cabinets under the windows
  ...[31, 32.2, 33.4].flatMap((z) => [block('trim', 21.85, 22.75, 0, 2.1, z - 0.5, z + 0.5), ...[0.4, 0.8, 1.2, 1.6].map((y) => block('glass', 22.75, 22.77, y, y + 0.28, z - 0.42, z + 0.42, { ghost: true }))]),
  block('boards', 30, 39.5, 0, 0.82, 43.5, 44.2), block('trim', 29.95, 39.55, 0.82, 0.88, 43.45, 44.2, { ghost: true }),
  // East wing: storage against the south wall
  block('boards', 50.5, 54, 0, 1.1, 43.4, 44.2), block('trim', 50.5, 54, 1.1, 1.16, 43.38, 44.2, { ghost: true }),
);

// -------------------------------------------------------------- courtyard
const pits = cfg.dangerZones.filter((z) => z.id.startsWith('fissure')).map((z) => ({ id: z.id, x0: z.x * M, x1: (z.x + z.w) * M, z0: z.y * M, z1: (z.y + z.h) * M, when: z.activeWhen! }));
const [p0, p1] = pits;
const yard = (x0: number, x1: number, z0: number, z1: number, m: Surface = 'asphalt') => block(m, x0, x1, -PIT - 1, 0, z0, z1);
boxes.push(
  yard(OUT.x1, p0.x0, -2, D + 2), yard(p0.x1, W + 30, -2, D + 2),
  yard(p0.x0, p0.x1, -2, p0.z0), yard(p0.x0, p0.x1, p0.z1, p1.z0), yard(p0.x0, p0.x1, p1.z1, D + 2),
  ...pits.map((p) => block('rock', p.x0 - 0.5, p.x1 + 0.5, -PIT - 1, -PIT, p.z0 - 0.5, p.z1 + 0.5)),
  // Ground around the station
  block('mud', -60, OUT.x0, -1, -0.02, -60, D + 60), block('mud', OUT.x0, OUT.x1, -1, -0.02, -60, OUT.z0), block('mud', OUT.x0, OUT.x1, -1, -0.02, OUT.z1, D + 60),
  block('mud', OUT.x1, W + 60, -1, -0.02, -60, -2), block('mud', OUT.x1, W + 60, -1, -0.02, D + 2, D + 60),
  // Road markings towards the goal
  ...[70.5, 73.5, 76.5, 79.5, 82.5, 85.5].map((x) => block('paint', x, x + 1.6, 0, 0.012, 24.93, 25.07, { ghost: true })),
  block('concrete', OUT.x1, OUT.x1 + 1.6, 0, 0.05, 22.4, 27.6, { ghost: true }),
);
// Fence around the courtyard, open where the road leaves
const fence = (x0: number, x1: number, z0: number, z1: number) => {
  const along = x1 - x0 > z1 - z0;
  const n = Math.round((along ? x1 - x0 : z1 - z0) / 2.4);
  return [
    block('trim', x0, x1, 0, 6, z0, z1, { hidden: true }),
    ...[0.4, 1.1, 1.8].map((y) => block('trim', x0 + (along ? 0 : 0.03), x1 - (along ? 0 : 0.03), y, y + 0.04, z0 + (along ? 0.03 : 0), z1 - (along ? 0.03 : 0), { ghost: true })),
    ...Array.from({ length: n + 1 }, (_, i) => {
      const [x, z] = along ? [x0 + ((x1 - x0) * i) / n, (z0 + z1) / 2] : [(x0 + x1) / 2, z0 + ((z1 - z0) * i) / n];
      return block('trim', x - 0.05, x + 0.05, 0, 2, z - 0.05, z + 0.05, { ghost: true });
    }),
  ];
};
boxes.push(
  ...fence(OUT.x1, W, 0.3, 0.4), ...fence(OUT.x1, W, D - 0.4, D - 0.3), ...fence(W - 0.3, W - 0.2, 0.3, 21), ...fence(W - 0.3, W - 0.2, 29, D - 0.3),
  block('trim', W - 0.3, W + 0.5, 0, 8, 20, 30, { hidden: true }),
);

const skyline: Box[] = [[-34, -22, 20, 13], [-38, 30, 16, 18], [20, -40, 26, 10], [66, -38, 18, 16], [20, 84, 24, 12], [70, 88, 20, 17], [W + 42, -6, 18, 14], [W + 46, 60, 20, 20]].map(([x, z, w, h]) => ({ m: 'concrete', size: [w, h, w * 0.7], at: [x, h / 2 - 1, z], ghost: true }));

const prop = (model: Prop['model'], x: number, z: number, yaw: number, dynamic = false): Prop => ({ model, at: [x, dynamic ? 0.05 : 0.01, z], yaw, dynamic });
const props: Prop[] = [
  prop('covered_car', 65.5, 8.5, 0.1), prop('covered_car', 65.6, 14.5, -0.08), prop('covered_car', 76.2, 34.2, 1.75),
  prop('street_lamp_01', 66.4, 21.8, 0), prop('street_lamp_01', 71.6, 28.8, 0), prop('street_lamp_01', 80.5, 21.5, 0), prop('street_lamp_01', 71, 45, 0),
  prop('concrete_road_barrier', 84.6, 20.2, 1.5), prop('concrete_road_barrier', 84.6, 29.8, 1.65), prop('concrete_road_barrier', 78.5, 15.6, 0.3),
  prop('barrel_01', 71.4, 8.2, 0, true), prop('barrel_01', 71.2, 9.2, 1, true), prop('barrel_01', 71.5, 38.6, 2, true), prop('barrel_01', 44.2, 42.6, 0.4, true), prop('barrel_01', 45, 43, 1.4, true),
  prop('steel_frame_shelves_03', 46.5, 6.4, 0), prop('steel_frame_shelves_03', 33, 34.6, Math.PI / 2),
];

/** Sides of the two partitions, away from their doorways: x, and the stretches of wall in z. */
const INNER: [number, [number, number][]][] = [
  [20.35, [[9, 19.5], [29.5, 43]]], [22.45, [[11, 19.5]]], [41.35, [[11, 16.5], [24.5, 43]]], [43.45, [[8, 16.5], [24.5, 43]]],
];

/** Where the survivor braces when they choose the interior wall: the closest one in the same room. */
function brace(px: number, py: number) {
  const [x, z] = [px * M, py * M];
  const room = (v: number) => (v < 21.4 ? 0 : v < 42.4 ? 1 : 2);
  let best = { d: Infinity, x, z };
  for (const [wx, runs] of INNER) {
    if (room(wx) !== room(x)) continue;
    for (const [a, b] of runs) {
      const wz = Math.min(b, Math.max(a, z));
      const d = Math.hypot(wx - x, wz - z);
      if (d < best.d) best = { d, x: wx, z: wz };
    }
  }
  return { x: best.x * PX_PER_M, y: best.z * PX_PER_M };
}

const near = (x: number, z: number, w: { x: number; y: number; w: number; h: number }, by: number) => x > w.x * M - by && x < (w.x + w.w) * M + by && z > w.y * M - by && z < (w.y + w.h) * M + by;
const yardWalls = cfg.walls.filter((w) => w.style === 'building');

const spec: World3DSpec = {
  cfg,
  // Into the lobby, towards the lab.
  yaw: -Math.PI / 2,
  mood: { fog: '#3b4244', fogNear: 14, sun: '#cfd3cf', sunPower: 1, sky: 0.15, ambient: 0.4 },
  surface: () => 0,
  // The shaking lasts as long as the hazard takes to reach 100, so the rate stays as in 2D.
  // Time triggers wait longer: walking through the station takes about twice as long here.
  rules: { timePenalty: 0.5, clock: 1.6 },
  boxes,
  skyline,
  barriers,
  props,
  rocks: [],
  trees: ([[26, 0], [31, -5], [37, 1], [43, -6], [22, -8], [12, -3], [-4, 10], [-6, 24], [-3, 38], [8, 52], [24, 56], [46, 51], [66, -6], [80, -7], [75, 56]] as [number, number][]).map(([x, z], i) => ({ at: [x, 0, z], scale: 1 + (i % 4) * 0.15, seed: (i % 6) + 1 })),
  scatter: { grass: [[-12, 60, -14, 4], [-12, 1.5, 4, 46], [0, 60, 46.5, 58]], chips: [[43.5, 55, 28.5, 34], [47, 53, 7, 13], [58, 69, 20, 30], [63, 84, 2, 48], [3, 61, 6.5, 43.5]] },
  views: {
    helmet: { off: [0, 0, -2.4] },
    evac: { yaw: Math.PI },
    repair: { yaw: Math.PI / 2, off: [1.5, 0, 0] },
    medkit: { yaw: -Math.PI / 2, off: [2.3, 0, 0] },
    seismic: { off: [0, 0, 0] },
    exit_door: { look: 'none' },
    shelf: { look: 'none' },
    road: { look: 'mast' },
    desk_lobby: { yaw: Math.PI / 2 },
    desk_lab2: { yaw: 0.06 },
    desk_east: { yaw: -Math.PI / 2 },
  },
  boards,
  // Status lights on the data racks
  glows: [31, 32.2, 33.4].flatMap((z, i) => [0.5, 0.9, 1.3, 1.7].map((y, k) => ({ color: (i + k) % 3 ? '#4fd1a5' : '#e2a33c', size: [0.015, 0.03, 0.05] as [number, number, number], at: [22.78, y, z - 0.3 + ((i * 3 + k) % 4) * 0.17] as [number, number, number] }))),
  lights: [[6, 12], [14, 12], [6, 25], [14, 25], [6, 38], [14, 38], [26, 12], [37, 12], [26, 24], [37, 24], [26, 36], [37, 36], [46, 14], [57, 14], [46, 26], [57, 26], [46, 38], [57, 38]].map(([x, z]) => [x, CEILING - 0.45, z]),
  roof: {
    height: CEILING,
    over: (x, z) => (x > IN.x0 + 0.4 && x < IN.x1 - 0.4 && z > IN.z0 + 0.4 && z < IN.z1 - 0.4) || (x >= OUT.x1 && (x < OUT.x1 + 2.5 || yardWalls.some((w) => near(x, z, w, 2.2) && !near(x, z, w, 0)))),
  },
  brace,
  pits: pits.map((p) => ({ id: p.id, box: block('asphalt', p.x0, p.x1, -0.4, 0, p.z0, p.z1), while: p.when, out: (z) => [p.x0 - 0.8, 0.06, z] })),
};
export default spec;
