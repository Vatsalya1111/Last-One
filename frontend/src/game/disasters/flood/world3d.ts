/**
 * The flooded settlement in 3D. Metres: X = map x / 20 (east), Z = map y / 20 (south), Y up.
 *
 * The town climbs gently from the river (south) to the foot of a cliff (north), so the water line
 * is where the ground height equals the water height: the same line the engine calls hazardY().
 * The ridge and the apartment roof are safe because they are high, not because of a list.
 */
import { building, type Box, type Building, type Prop, type Surface } from '../../world3d/level';
import type { World3DSpec } from '../../world3d/spec';
import { PX_PER_M } from '../../engine/units';
import cfg from './config';

export const SLOPE = 0.06;
export const RIDGE = 8;
const M = 1 / PX_PER_M;
const W = cfg.world.w * M;
const D = cfg.world.h * M;
const CLIFF = 300 * M;
const TRAIL = { x0: 1480 * M, x1: 1590 * M, top: 300 * M, foot: 800 * M };
const ROOF = { x0: 290 * M, x1: 570 * M, z0: 410 * M, z1: 632 * M };
const BRIDGE = { x0: 400 * M, x1: 460 * M };

/** Town ground at a distance from the north edge of the map, in metres. */
export const ground = (z: number) => (D - z) * SLOPE;
const trail = (z: number) => {
  const foot = ground(TRAIL.foot);
  return foot + ((TRAIL.foot - z) / (TRAIL.foot - TRAIL.top)) * (RIDGE - foot);
};

function surface(px: number, py: number) {
  const x = px * M;
  const z = py * M;
  if (z <= CLIFF) return RIDGE;
  if (x >= ROOF.x0 && x <= ROOF.x1 && z >= ROOF.z0 && z <= ROOF.z1) return RIDGE;
  if (x >= BRIDGE.x0 && x <= BRIDGE.x1 && z < ROOF.z0) return RIDGE;
  if (x >= TRAIL.x0 && x <= TRAIL.x1 && z <= TRAIL.foot) return trail(z);
  return ground(z);
}

const { fromY = 0, toY = 0 } = cfg.hazard;
const water = (hazard: number) => ground((fromY + (toY - fromY) * (hazard / 100)) * M);

/** A flat strip lying on a slope that rises to the north. */
function strip(m: Surface, x0: number, x1: number, z0: number, z1: number, height: (z: number) => number, thick = 1, extra: Partial<Box> = {}): Box {
  const rise = height(z0) - height(z1);
  const run = z1 - z0;
  const a = Math.atan2(rise, run);
  return {
    m,
    size: [x1 - x0, thick, Math.hypot(rise, run)],
    at: [(x0 + x1) / 2, (height(z0) + height(z1)) / 2 - (Math.cos(a) * thick) / 2, (z0 + z1) / 2 - (Math.sin(a) * thick) / 2],
    rot: [a, 0, 0],
    ...extra,
  };
}
const road = (x0: number, x1: number, z0: number, z1: number, m: Surface = 'asphalt', lift = 0.03) => strip(m, x0, x1, z0, z1, (z) => ground(z) + lift, 0.3, { ghost: true });
const block = (m: Surface, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, extra: Partial<Box> = {}): Box => ({
  m,
  size: [x1 - x0, y1 - y0, z1 - z0],
  at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  ...extra,
});

/** Storeys and material of each town building, by its English label. */
const LOOK: Record<string, Pick<Building, 'h' | 'm' | 'faces' | 'door'>> = {
  'Community Hall': { h: 5.6, m: 'brick', faces: ['n', 's', 'e', 'w'], door: { face: 's', at: 0 } },
  Pharmacy: { h: 4.4, m: 'concrete', faces: ['s', 'e', 'w'], door: { face: 's', at: 0 } },
  'Bus Depot': { h: 4.6, m: 'concrete', faces: ['n', 's', 'e', 'w'] },
  Houses: { h: 7.4, m: 'brick', faces: ['n', 's', 'e'] },
  Warehouse: { h: 6, m: 'brick', faces: ['w', 's'] },
};

const boxes: Box[] = [];
const barriers: World3DSpec['barriers'] = [];

// ------------------------------------------------------- from the map's own walls
for (const w of cfg.walls) {
  const [x0, x1, z0, z1] = [w.x * M, (w.x + w.w) * M, w.y * M, (w.y + w.h) * M];
  const mid = (z0 + z1) / 2;
  switch (w.style) {
    case 'building': {
      const look = LOOK[w.label!.en];
      boxes.push(...building({ ...look, x: (x0 + x1) / 2, z: mid, w: x1 - x0, d: z1 - z0, base: ground(mid), dig: 1 }));
      break;
    }
    case 'cliff':
      if (z0 < CLIFF) {
        boxes.push(block('rock', x0, x1, -1, RIDGE, z0, z1));
      } else {
        // Trail side walls: step up with the path, always too high to climb from the town.
        const parts = 7;
        for (let i = 0; i < parts; i++) {
          const a = z0 + ((z1 - z0) * i) / parts;
          const b = z0 + ((z1 - z0) * (i + 1)) / parts;
          boxes.push(block('rock', x0, x1, -1, Math.max(trail(a) + 0.7, ground(a) + 2.8), a, b));
        }
      }
      break;
    case 'wall':
      // The apartment block's outline is the parapet around its roof. Higher beside the bridge, so the hatch can't be walked around.
      boxes.push(block('concrete', x0, x1, RIDGE, RIDGE + (w.w === 100 ? 2.3 : 1.05), z0, z1));
      break;
    case 'fence':
      if (w.id) barriers.push({ id: w.id, while: w.activeWhen, kind: w.id === 'gate' ? 'gate' : 'hatch', box: w.id === 'gate' ? block('trim', x0, x1, ground(mid), ground(mid) + 2.7, z0, z1) : block('trim', x0, x1, RIDGE, RIDGE + 2.3, z0, z1) });
      else {
        // Bridge rails: posts and two bars, with a plain collider.
        boxes.push(block('trim', x0, x1, RIDGE, RIDGE + 1.1, z0, z1, { hidden: true }));
        const cx = (x0 + x1) / 2;
        for (const y of [0.55, 1.05]) boxes.push(block('trim', cx - 0.03, cx + 0.03, RIDGE + y - 0.03, RIDGE + y + 0.03, z0, z1, { ghost: true }));
        for (let z = z0; z <= z1 + 0.01; z += 1) boxes.push(block('trim', cx - 0.04, cx + 0.04, RIDGE - 0.2, RIDGE + 1.1, z - 0.04, z + 0.04, { ghost: true }));
      }
      break;
    case 'rubble': {
      // Collapsed overpass: one collider for the heap, loose slabs for the look.
      const g = ground(mid);
      const cx = (x0 + x1) / 2;
      boxes.push(
        block('concrete', x0, x1, g - 1, g + 1.9, z0, z1, { hidden: true }),
        { m: 'concrete', size: [7.6, 0.5, 3.4], at: [cx - 0.3, g + 1.1, mid], rot: [0.2, 0.08, 0.2], ghost: true },
        { m: 'concrete', size: [4.2, 0.5, 3], at: [cx + 2, g + 1.5, mid - 0.2], rot: [-0.3, 0.3, -0.34], ghost: true },
        { m: 'concrete', size: [1.6, 1.4, 1.5], at: [cx - 3, g + 0.5, mid + 0.6], rot: [0.3, 0.5, 0.1], ghost: true },
        { m: 'concrete', size: [1.3, 1, 1.7], at: [cx + 3.1, g + 0.4, mid + 0.8], rot: [0, 0.9, 0.3], ghost: true },
        // What is left of the deck, still hanging from the cliff.
        { m: 'concrete', size: [6, 0.6, 3], at: [cx + 3, RIDGE - 0.6, CLIFF + 1], rot: [-0.1, 0, 0.03], ghost: true },
      );
      break;
    }
  }
}

// ----------------------------------------------------------------- terrain
boxes.push(
  strip('mud', -40, W + 40, CLIFF - 1, D + 1, ground, 1.2),
  strip('rock', -40, W + 40, D + 1, D + 14, (z) => ground(D + 1) - (z - D - 1) * 0.45, 1, { ghost: true }),
  // Ridge: rock with a layer of soil on top.
  block('rock', -40, W + 40, -2, RIDGE - 0.25, -34, CLIFF - 0.5),
  block('mud', -40, W + 40, RIDGE - 0.25, RIDGE, -34, CLIFF),
  strip('mud', TRAIL.x0, TRAIL.x1, TRAIL.top, TRAIL.foot, trail, 1),
  // Roads
  road(11, 16, 35.2, D + 0.6),
  road(16, 71, 35.2, 39.8),
  road(46.5, 50.5, 20, 35.2),
  road(46.5, 50.5, 39.8, D + 0.6),
  road(66, 83, 39.8, 47),
  road(16, 46.5, 33.4, 35.2, 'concrete', 0.07),
  road(50.5, 71, 33.4, 35.2, 'concrete', 0.07),
  road(16, 46.5, 39.8, 41.2, 'concrete', 0.07),
  road(50.5, 66, 39.8, 41.2, 'concrete', 0.07),
  ...Array.from({ length: 13 }, (_, i) => road(18 + i * 4, 20 + i * 4, 37.43, 37.57, 'paint', 0.045)),
);

// --------------------------------------------------------- apartment block
const front = ROOF.z1;
const roofGround = ground((ROOF.z0 + ROOF.z1) / 2);
const roofX = (ROOF.x0 + ROOF.x1) / 2;
boxes.push(
  ...building({ x: roofX, z: (ROOF.z0 + ROOF.z1) / 2, w: ROOF.x1 - ROOF.x0, d: ROOF.z1 - ROOF.z0, h: RIDGE - roofGround, base: roofGround, dig: 1, m: 'brick', faces: ['s', 'e', 'w'], door: { face: 's', at: 0 } }).filter((b) => b.size[1] !== 0.5),
  // Roof surface and furniture
  block('concrete', ROOF.x0 - 0.1, ROOF.x1 + 0.1, RIDGE - 0.3, RIDGE + 0.005, ROOF.z0 - 0.1, ROOF.z1 + 0.1, { ghost: true }),
  block('concrete', 25, 27.6, RIDGE, RIDGE + 2.4, 27.5, 30.5),
  block('trim', 16, 17.6, RIDGE, RIDGE + 0.9, 23, 24.2),
  block('trim', 16, 17.6, RIDGE, RIDGE + 0.9, 25.5, 26.7),
  // Bridge deck
  block('planks', BRIDGE.x0, BRIDGE.x1, RIDGE - 0.15, RIDGE, CLIFF - 0.3, ROOF.z0 + 0.4),
  block('trim', BRIDGE.x0 + 0.1, BRIDGE.x0 + 0.3, RIDGE - 0.45, RIDGE - 0.15, CLIFF, ROOF.z0, { ghost: true }),
  block('trim', BRIDGE.x1 - 0.3, BRIDGE.x1 - 0.1, RIDGE - 0.45, RIDGE - 0.15, CLIFF, ROOF.z0, { ghost: true }),
  // Fire escape on the south wall: two landings, ladders and the top rail
  ...[3.4, 5.9].flatMap((y) => [block('trim', 19.8, 23.4, y - 0.06, y, front, front + 1.1, { ghost: true }), block('trim', 19.8, 23.4, y + 0.95, y + 1, front + 1.05, front + 1.1, { ghost: true }), block('trim', 19.8, 19.86, y, y + 1, front, front + 1.1, { ghost: true }), block('trim', 23.34, 23.4, y, y + 1, front, front + 1.1, { ghost: true })]),
  ...[[21.5, 1.6, 3.4], [20.6, 3.4, 5.9], [22.4, 5.9, 8.9]].flatMap(([x, y0, y1]) => [
    block('trim', x - 0.26, x - 0.22, y0, y1, front + 0.5, front + 0.54, { ghost: true }),
    block('trim', x + 0.22, x + 0.26, y0, y1, front + 0.5, front + 0.54, { ghost: true }),
    ...Array.from({ length: Math.floor((y1 - y0) / 0.32) }, (_, i) => block('trim', x - 0.24, x + 0.24, y0 + 0.2 + i * 0.32, y0 + 0.23 + i * 0.32, front + 0.5, front + 0.53, { ghost: true })),
  ]),
);

// ------------------------------------------------------------------- edges
const wall = (x0: number, x1: number, z0: number, z1: number) => block('trim', x0, x1, -4, 30, z0, z1, { hidden: true });
boxes.push(wall(-1, 0, -2, D + 1), wall(W, W + 1, -2, D + 1), wall(-1, W + 1, -1, 0.6), wall(-1, W + 1, D - 0.2, D + 1));
// River railing
for (const y of [0.5, 1]) boxes.push(block('trim', 0, W, ground(D) + y, ground(D) + y + 0.05, D - 0.1, D - 0.04, { ghost: true }));
for (let x = 0; x <= W; x += 2.5) boxes.push(block('trim', x - 0.04, x + 0.04, -0.3, ground(D) + 1.05, D - 0.11, D - 0.03, { ghost: true }));
// Houses and yard walls along the west and east sides
const side = (x: number, z: number, w: number, d: number, h: number, m: Building['m'], face: 'e' | 'w') => building({ x, z, w, d, h, base: ground(z), dig: 1.5, m, faces: [face, 's'], ghost: true });
boxes.push(
  ...side(-5.2, 21, 10, 9, 9, 'concrete', 'e'), ...side(-5.2, 33, 10, 10, 12.4, 'brick', 'e'), ...side(-5.2, 49, 10, 12, 9, 'concrete', 'e'),
  ...side(W + 5.2, 22, 10, 11, 12.4, 'concrete', 'w'), ...side(W + 5.2, 45, 10, 9, 9, 'brick', 'w'), ...side(W + 5.2, 54, 10, 6, 5.6, 'concrete', 'w'),
  block('brick', -0.4, 0, -1, ground(40) + 2.4, 15.5, D, { ghost: true }),
  block('brick', W, W + 0.4, -1, ground(40) + 2.4, 15.5, D, { ghost: true }),
);

const skyline: Box[] = [
  [-30, 12, 18, 34], [-34, 44, 16, 26], [W + 30, 18, 18, 38], [W + 32, 48, 16, 28],
  // Across the river
  [-8, 112, 18, 30], [14, 118, 14, 44], [34, 108, 16, 24], [54, 120, 18, 50], [76, 110, 14, 30], [98, 116, 18, 38],
].map(([x, z, w, h]): Box => ({ m: 'concrete', size: [w, h, w], at: [x, h / 2 - 3, z], ghost: true }));

const on = (x: number, z: number): [number, number, number] => [x, surface(x * PX_PER_M, z * PX_PER_M), z];
const prop = (model: Prop['model'], x: number, z: number, yaw: number, dynamic = false): Prop => {
  const [px, py, pz] = on(x, z);
  return { model, at: [px, py + (dynamic ? 0.05 : 0.02), pz], yaw, dynamic };
};
const props: Prop[] = [
  prop('covered_car', 48.8, 45, 0.15), prop('covered_car', 28.5, 38.6, 1.62), prop('covered_car', 62.5, 36.6, 1.45), prop('covered_car', 12.4, 50.5, 3.2), prop('covered_car', 48, 27, 0.5), prop('covered_car', 72.5, 44.6, 2.1),
  ...[46.9, 48.5, 50.1].map((x, i) => prop('concrete_road_barrier', x, 21.4 + (i % 2) * 0.3, i * 0.12 - 0.1)),
  prop('concrete_road_barrier', 36, 41.4, 0.2), prop('concrete_road_barrier', 69, 41.2, 0.9),
  ...[18, 32, 56, 69].map((x) => prop('street_lamp_01', x, 34.4, 0)),
  ...[25, 42, 64].map((x) => prop('street_lamp_01', x, 40.5, 0)),
  prop('street_lamp_01', 10.3, 46, 0), prop('street_lamp_01', 79.5, 10, 0),
  prop('barrel_01', 57, 41.9, 0, true), prop('barrel_01', 57.8, 42.2, 1, true), prop('barrel_01', 33.6, 31, 2, true), prop('barrel_01', 82, 41.8, 0.5, true),
];

const rocks: World3DSpec['rocks'] = [
  { at: on(6, 16.6), yaw: 0.4, scale: 1.2, n: 0 }, { at: on(31.5, 16.4), yaw: 2, scale: 1.3, n: 1 }, { at: on(54, 16.2), yaw: 1, scale: 1.1, n: 4 },
  { at: on(64, 16.5), yaw: 4, scale: 1.3, n: 5 }, { at: on(87, 16.4), yaw: 2.4, scale: 1.2, n: 0 }, { at: on(70.8, 33), yaw: 1.2, scale: 1, n: 3 },
  { at: on(34, 6), yaw: 3, scale: 1.2, n: 1 }, { at: on(60, 3.5), yaw: 5, scale: 1.3, n: 4 }, { at: on(48, 11.5), yaw: 0.6, scale: 0.9, n: 2 },
];

const TREE_SPOTS: [number, number][] = [
  // Town
  [8, 33], [31.5, 24], [32, 47], [38, 52], [62, 29], [66.5, 22], [43, 47], [70, 52], [86.5, 46], [5, 22], [27, 45.5],
  // Ridge
  [4, 5], [10, 9], [16, 3], [27, 7], [31, 12], [39, 3], [44, 8], [52, 5], [57, 10], [65, 7], [70, 3], [88, 3],
  // Behind the edge of the map
  [8, -4], [20, -6], [33, -3], [47, -7], [61, -4], [74, -6], [85, -5],
];
const trees: World3DSpec['trees'] = TREE_SPOTS.map(([x, z], i) => ({ at: z < 0 ? [x, RIDGE, z] : on(x, z), scale: 0.9 + ((i * 7) % 6) * 0.1, seed: (i % 6) + 1 }));

const spec: World3DSpec = {
  cfg,
  // Towards the ambulance.
  yaw: -0.75,
  mood: { fog: '#5d676b', fogNear: 10, sun: '#b9c8d6', sunPower: 1.15, sky: 0.17, ambient: 0.42 },
  surface,
  water,
  // The survivor runs at 4 m/s here and crosses the 2D map at 8.75 m/s, so the water gets about twice the time.
  rules: { rate: 0.42, timePenalty: 0.5, drain: 2, deep: 0.8 },
  boxes,
  skyline,
  barriers,
  props,
  rocks,
  trees,
  scatter: { grass: [[0, 10.5, 15, 34], [17, 46, 41.5, 57], [51, 90, 48, 57], [50.8, 71, 27.5, 33], [1, 89, -8, 14.6]], chips: [[17, 70, 33, 42], [38, 52, 15, 23], [10, 17, 36, 56]] },
};
export default spec;
