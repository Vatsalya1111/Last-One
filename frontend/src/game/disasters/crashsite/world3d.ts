/**
 * The wreck of AURORA-7 in 3D. Metres: X = map x / 20 (east), Z = map y / 20 (south), Y up.
 *
 * The habitat section lies on its belly where it stopped: a ribbed tunnel with half its skin gone,
 * open to the night. East of it the engine burns, and the ridge path leads between two cliffs.
 */
import type { Box, Prop, Surface } from '../../world3d/level';
import type { Vec3, World3DSpec } from '../../world3d/spec';
import { makeTerrain, smoothstep } from '../../world3d/terrain';
import { PX_PER_M } from '../../engine/units';
import cfg from './config';

const M = 1 / PX_PER_M;
const W = cfg.world.w * M;
const D = cfg.world.h * M;
/** Outside of the hull. */
export const HULL = { x0: 6, x1: 31, z0: 15, z1: 30, height: 5.6, wall: 1.9 };
export const BREACH = { x: 13, width: 1.5 };
const MID = (HULL.z0 + HULL.z1) / 2;
const HALF = (HULL.z1 - HULL.z0) / 2;

/** Always the same numbers, so the wreck looks the same on every visit. */
const r = (a: number, b: number) => Math.abs((Math.sin(a * 127.1 + b * 311.7) * 43758.5453) % 1);

// ----------------------------------------------------------------- ground
/** The furrow the ship ploughed, coming from the west. */
const furrow = (x: number, z: number) => (x < HULL.x0 + 3 ? -1.5 * Math.exp(-(((z - MID) / 5) ** 2)) * (1 - smoothstep(0, HULL.x0 + 3, x)) + 0.9 * Math.exp(-(((Math.abs(z - MID) - 8.2) / 1.6) ** 2)) * (1 - smoothstep(1, HULL.x0 + 1, x)) : 0);
const terrain = makeTerrain(
  (x, z) => {
    let h = 0.22 * Math.sin(x * 0.19 + 2) * Math.cos(z * 0.23) + 0.08 * Math.sin(x * 0.8 + z * 0.6) + furrow(x, z);
    if (x > HULL.x0 - 1.5 && x < HULL.x1 + 1.2 && z > HULL.z0 - 1.5 && z < HULL.z1 + 1.5) h = Math.min(h, -0.12);
    h += smoothstep(44, 66, x) * 1.8;
    if (z < 1) h += (1 - z) * 0.35;
    if (z > D - 1) h += (z - D + 1) * 0.3;
    if (x > W) h -= (x - W) * 0.12;
    return h;
  },
  [-45, 115, -42, 88],
  1,
);
const inHull = (x: number, z: number) => x >= HULL.x0 && x <= HULL.x1 && z >= HULL.z0 && z <= HULL.z1;
const surface = (px: number, py: number) => (inHull(px * M, py * M) ? 0 : terrain.at(px * M, py * M));
const ground = (x: number, z: number) => surface(x * PX_PER_M, z * PX_PER_M);
const on = (x: number, z: number, up = 0): Vec3 => [x, ground(x, z) + up, z];

const block = (m: Surface, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, extra: Partial<Box> = {}): Box => ({
  m, size: [x1 - x0, y1 - y0, z1 - z0], at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], ...extra,
});

const boxes: Box[] = [];
const props: Prop[] = [];
const rocks: World3DSpec['rocks'] = [];
const barriers: World3DSpec['barriers'] = [];
const glows: NonNullable<World3DSpec['glows']> = [];

// ------------------------------------------------------- from the map's own walls
for (const [i, w] of cfg.walls.entries()) {
  const [x0, x1, z0, z1] = [w.x * M, (w.x + w.w) * M, w.y * M, (w.y + w.h) * M];
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const g = ground(cx, cz);
  if (w.id === 'hatch') barriers.push({ id: w.id, while: w.activeWhen, kind: 'hatch', box: block('trim', x0, x1, 0, 2.6, z0, z1) });
  else if (w.style === 'wall') {
    // The straight lower part of the hull. The tear in the south side stays closed to walking: leaving through it is a decision.
    boxes.push(block('hull', x0, x1, -0.3, 6.5, z0, z1, { hidden: true }));
  } else if (w.style === 'cliff') {
    boxes.push(block('rock', x0, x1, g - 2, g + 7, z0, z1, { hidden: true }), block('rock', x0 + 0.5, x1 - 0.3, g - 2, g + 5, z0 + 0.3, z1 - 0.3));
    const n = Math.round((z1 - z0) / 3.6);
    for (let k = 0; k < n; k++) for (const side of [-1, 1]) props.push({ model: 'rock_face_01', at: [side < 0 ? x0 + 0.6 : x1 - 0.6, g - 0.6, z0 + ((k + 0.5) * (z1 - z0)) / n], yaw: (side * Math.PI) / 2 + (k % 2) * 0.35 - 0.17, scale: 1.2 + (k % 3) * 0.16, ghost: true });
  } else if (i === 6) {
    // Inside: part of the ceiling has come down.
    boxes.push(block('hull', x0, x1, 0, 2.1, z0, z1, { hidden: true }));
    for (let k = 0; k < 15; k++) boxes.push({ m: k % 3 ? 'hull' : 'scorch', size: [1.1 + r(k, 1) * 1.6, 0.1, 0.8 + r(k, 2) * 1.5], at: [cx + (r(k, 3) - 0.5) * 1, 0.25 + r(k, 4) * 1.7, z0 + ((k + 0.5) * (z1 - z0)) / 15], rot: [r(k, 5) * 1.4 - 0.7, r(k, 6) * 3, r(k, 7) * 1.6 - 0.8], ghost: true });
  } else if (w.label?.en === 'Engine block') {
    // The engine itself is round, so the scene draws it (Crash.tsx); this is what the player bumps into.
    boxes.push(block('scorch', x0, x1, g - 0.5, g + 4, z0, z1, { hidden: true }));
  } else if (w.label?.en === 'Wing section') {
    boxes.push(block('hull', x0, x1, g - 0.5, g + 1.5, z0, z1, { hidden: true }));
    boxes.push({ m: 'hull', size: [11.5, 0.34, 4.6], at: [cx, g + 0.95, cz], rot: [0.26, 0.05, 0.12], ghost: true }, { m: 'scorch', size: [5, 0.36, 4.5], at: [cx + 3.4, g + 1.36, cz], rot: [0.26, 0.05, 0.12], ghost: true });
    for (let k = 0; k < 8; k++) boxes.push({ m: 'trim', size: [0.12, 0.42, 4.7], at: [cx - 5 + k * 1.42, g + 0.95 + (k - 3.5) * 0.17, cz], rot: [0.26, 0.05, 0.12], ghost: true });
  } else {
    boxes.push(block('scorch', x0, x1, g - 0.5, g + 1.9, z0, z1, { hidden: true }));
    for (let k = 0; k < 16; k++) boxes.push({ m: (['hull', 'trim', 'scorch'] as const)[k % 3], size: [0.8 + r(k, 11) * 2.2, 0.14 + r(k, 12) * 0.35, 0.7 + r(k, 13) * 1.6], at: [cx + (r(k, 14) - 0.5) * 4.4, g + 0.15 + r(k, 15) * 1.4, cz + (r(k, 16) - 0.5) * 3], rot: [r(k, 17) - 0.5, r(k, 18) * 3, r(k, 19) - 0.5], ghost: true });
  }
}

// ------------------------------------------------------------------- hull
/** Outline of the hull: straight up the sides, then over the top. `k` from 0 (south floor) to 1 (north floor). */
function rib(k: number): [number, number] {
  const a = k * Math.PI;
  return [MID + Math.cos(a) * (HALF - 0.4), HULL.wall + Math.sin(a) * (HULL.height - HULL.wall)];
}
const SEGMENTS = 11;
const bay = 2.5;
const bays = Math.round((HULL.x1 - HULL.x0) / bay);
for (let b = 0; b <= bays; b++) {
  const x = HULL.x0 + b * bay;
  // Posts and arch. The arch is broken off at the two middle ribs.
  for (const side of [-1, 1]) boxes.push(block('trim', x - 0.14, x + 0.14, 0, HULL.wall + 0.1, MID + side * (HALF - 0.4) - 0.2, MID + side * (HALF - 0.4) + 0.2, { ghost: true }));
  for (let s = 0; s < SEGMENTS; s++) {
    if ((b === 5 || b === 6) && s > 3 && s < 8) continue;
    const [z0, y0] = rib(s / SEGMENTS);
    const [z1, y1] = rib((s + 1) / SEGMENTS);
    const a = Math.atan2(y1 - y0, z1 - z0);
    boxes.push({ m: 'trim', size: [0.28, 0.34, Math.hypot(z1 - z0, y1 - y0) + 0.12], at: [x, (y0 + y1) / 2, (z0 + z1) / 2], rot: [-a, 0, 0], ghost: true });
  }
}
for (let b = 0; b < bays; b++) {
  const x = HULL.x0 + (b + 0.5) * bay;
  for (let s = 0; s < SEGMENTS; s++) {
    // More and more of the skin is missing towards the top and the middle, where the hull broke.
    const open = 0.16 + 0.5 * Math.exp(-(((b - 5) / 2) ** 2)) + (s > 2 && s < 8 ? 0.2 : 0);
    if (r(b * 13 + s, 21) < open) continue;
    const [z0, y0] = rib(s / SEGMENTS);
    const [z1, y1] = rib((s + 1) / SEGMENTS);
    const a = Math.atan2(y1 - y0, z1 - z0);
    const bent = r(b * 7 + s, 22) < 0.18 ? (r(b, s) - 0.5) * 0.5 : 0;
    boxes.push({ m: r(b, s + 40) < 0.3 ? 'scorch' : 'hull', size: [bay - 0.1, 0.09, Math.hypot(z1 - z0, y1 - y0) + 0.02], at: [x, (y0 + y1) / 2 + 0.16, (z0 + z1) / 2], rot: [-a + bent, 0, bent * 0.6], ghost: true });
  }
  // Side walls: outer skin, padded lining, a lighter band. The south wall is torn open at the breach.
  for (const side of [-1, 1]) {
    const z = MID + side * (HALF - 0.4);
    const torn = side > 0 && Math.abs(x - BREACH.x) < bay / 2 + 0.3;
    if (torn) {
      boxes.push(
        block('hull', x - bay / 2, BREACH.x - BREACH.width / 2, 0, HULL.wall, z - 0.06, z + 0.06, { ghost: true }), block('hull', BREACH.x + BREACH.width / 2, x + bay / 2, 0, HULL.wall, z - 0.06, z + 0.06, { ghost: true }),
        ...[0, 1, 2, 3, 4, 5].map((k): Box => ({ m: 'hull', size: [0.36 + r(k, 31) * 0.3, 0.05, 0.5 + r(k, 32) * 0.5], at: [BREACH.x + (k < 3 ? -1 : 1) * (BREACH.width / 2 + 0.02), 0.3 + (k % 3) * 0.6, z + 0.3], rot: [r(k, 33) * 1.2 - 0.6, (k < 3 ? -1 : 1) * 0.9, 1.4], ghost: true })),
        { m: 'hull', size: [BREACH.width + 0.5, 0.06, 0.7], at: [BREACH.x, HULL.wall - 0.05, z + 0.25], rot: [0.7, 0, 0.1], ghost: true },
      );
      continue;
    }
    boxes.push(block('hull', x - bay / 2, x + bay / 2, 0, HULL.wall, z - 0.06, z + 0.06, { ghost: true }), block('lining', x - bay / 2 + 0.2, x + bay / 2 - 0.2, 0.25, 1.55, z - side * 0.14 - 0.05, z - side * 0.14 + 0.05, { ghost: true }));
    boxes.push(block('trim', x - bay / 2 + 0.2, x + bay / 2 - 0.2, 1.62, 1.74, z - side * 0.16 - 0.04, z - side * 0.16 + 0.04, { ghost: true }));
  }
}
boxes.push(
  // Deck, and the two ends
  block('floor', HULL.x0, HULL.x1, -0.6, 0, HULL.z0, HULL.z1),
  ...[HULL.x0 + 0.2, HULL.x1 - 0.2].flatMap((x, e) => {
    const out: Box[] = [];
    for (let z = HULL.z0 + 0.4; z < HULL.z1 - 0.4; z += 1.2) {
      if (e && z > 20 && z < 24) continue;
      const top = HULL.wall + Math.sqrt(Math.max(0, 1 - ((z + 0.6 - MID) / HALF) ** 2)) * (HULL.height - HULL.wall);
      out.push(block(r(z, e + 50) < 0.3 ? 'scorch' : 'hull', x - 0.1, x + 0.1, 0, top - r(z, e + 51) * 0.7, z, z + 1.16, { ghost: true }));
    }
    return out;
  }),
  // Frame around the hatch
  block('trim', 30.5, 31.1, 0, 2.9, 20.6, 21, { ghost: true }), block('trim', 30.5, 31.1, 0, 2.9, 24, 24.4, { ghost: true }), block('trim', 30.5, 31.1, 2.6, 3, 20.6, 24.4, { ghost: true }),
  // Crew seats, two rows, some torn loose
  ...[[9.3, 19.6, 0], [9.3, 21.4, 0.1], [9.3, 25.6, 0], [12.4, 19.7, 0.4], [11.9, 24.8, -0.9]].flatMap(([x, z, yaw]): Box[] => [
    { m: 'lining', size: [0.62, 0.16, 0.6], at: [x, 0.46, z], rot: [0, yaw, 0] }, { m: 'lining', size: [0.14, 0.9, 0.6], at: [x - Math.cos(yaw) * 0.32, 0.92, z + Math.sin(yaw) * 0.32], rot: [0, yaw, 0.16], ghost: true },
    { m: 'trim', size: [0.4, 0.38, 0.4], at: [x, 0.2, z], rot: [0, yaw, 0], ghost: true },
  ]),
  // Instrument racks along the north side
  ...[10.8, 12.2, 20, 21.4].flatMap((x, k): Box[] => [block('trim', x - 0.62, x + 0.62, 0, 1.85, 15.9, 16.7), ...[0.3, 0.75, 1.2].map((y) => block(k % 2 ? 'glass' : 'scorch', x - 0.5, x + 0.5, y, y + 0.32, 16.7, 16.73, { ghost: true }))]),
  // The frame that pins Meera
  { m: 'trim', size: [3.6, 0.26, 0.26], at: [22.2, 0.72, 24.6], rot: [0, 0.5, 0.24], ghost: true }, { m: 'trim', size: [0.24, 0.24, 3.2], at: [23.4, 0.5, 25.2], rot: [0.16, 0.3, 0], ghost: true }, { m: 'hull', size: [1.8, 0.09, 1.2], at: [24.6, 0.5, 26.6], rot: [0.3, 0.6, 0.3], ghost: true },
  // Cables hanging from the broken arch
  ...Array.from({ length: 11 }, (_, k): Box => ({ m: 'scorch', size: [0.035, 1.1 + r(k, 61) * 1.9, 0.035], at: [16.5 + r(k, 62) * 7, 4.9 - (1.1 + r(k, 61) * 1.9) / 2, 18 + r(k, 63) * 9], rot: [r(k, 64) * 0.3 - 0.15, 0, r(k, 65) * 0.3 - 0.15], ghost: true })),
);
// Torn pieces scattered from the furrow to the ridge
for (let k = 0; k < 46; k++) {
  const [x, z] = [2 + r(k, 71) * 54, 3 + r(k, 72) * 39];
  if (inHull(x, z) || Math.abs(z - 23) < 1.2) continue;
  const s = 0.3 + r(k, 73) ** 2 * 1.5;
  boxes.push({ m: (['hull', 'scorch', 'trim', 'hull'] as const)[k % 4], size: [s * 1.5, 0.07, s], at: on(x, z, 0.1 + s * 0.16), rot: [r(k, 74) * 0.9 - 0.45, r(k, 75) * 6, r(k, 76) * 0.9 - 0.45], ghost: true });
}
const wall = (x0: number, x1: number, z0: number, z1: number) => block('trim', x0, x1, -6, 30, z0, z1, { hidden: true });
boxes.push(wall(-1, 0.5, -2, D + 2), wall(W - 0.5, W + 1, -2, D + 2), wall(-1, W + 1, -1, 0.5), wall(-1, W + 1, D - 0.5, D + 1));

// ------------------------------------------------------------------ lights
// Emergency strips, and the few instruments still alive
for (const [x, z, lit] of [[8.4, 15.72, 5], [13.5, 15.72, 0], [18.6, 29.28, 4], [23.6, 15.72, 5], [28.6, 29.28, 0]] as const) glows.push({ color: '#ff3a26', size: [1.1, 0.06, 0.05], at: [x, 1.82, z], light: lit || undefined, out: [0, 0.1, z < MID ? 0.9 : -0.9] });
for (let k = 0; k < 9; k++) glows.push({ color: k % 3 ? '#e2a33c' : '#5fb4e6', size: [0.05, 0.03, 0.02], at: [10.4 + (k % 3) * 0.28 + (k > 4 ? 9.3 : 0), 0.42 + Math.floor(k / 3) * 0.45, 16.75] });

// A work lamp still burning on the floor beside Meera
glows.push({ color: '#ffd9a0', size: [0.16, 0.12, 0.2], at: [21.4, 0.08, 26.6], light: 7, out: [0.3, 0.7, -0.4] });

// ------------------------------------------------------------------ forest
const TRAIL: [number, number][] = [[31, 22.5], [38, 23], [47, 24.5], [56, 23.5], [66, 23], [72, 23]];
function trail(x: number, z: number) {
  let best = Infinity;
  for (let i = 1; i < TRAIL.length; i++) {
    const [[ax, az], [bx, bz]] = [TRAIL[i - 1], TRAIL[i]];
    const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    best = Math.min(best, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)));
  }
  return best;
}
const pines: NonNullable<World3DSpec['pines']> = [];
{
  let s = 8123;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let tries = 0; tries < 7000 && pines.length < 300; tries++) {
    const [x, z] = [-34 + rnd() * 138, -34 + rnd() * 112];
    const solid = x > 0 && x < W && z > 0 && z < D;
    // Nothing is left standing where the ship came down.
    if (x < HULL.x1 + 4 && Math.abs(z - MID) < 12.5) continue;
    if (trail(x, z) < 3.4 || (solid && (cfg.objects.some((o) => Math.hypot(o.x * M - x, o.y * M - z) < 3) || [...cfg.walls, ...cfg.dangerZones].some((w) => x > w.x * M - 2 && x < (w.x + w.w) * M + 2 && z > w.y * M - 2 && z < (w.y + w.h) * M + 2)))) continue;
    if (pines.some((p) => Math.hypot(p.at[0] - x, p.at[2] - z) < (solid ? 4.4 : 3.2))) continue;
    pines.push({ at: [x, terrain.at(x, z) - 0.15, z], scale: 0.8 + rnd() * 0.7, solid });
  }
}
rocks.push(...([[35, 33, 1.3, 1], [52, 12, 1.6, 4], [57.4, 25.8, 1.2, 2], [33.5, 10, 1.4, 5], [48, 40, 1.5, 0], [66.5, 17, 1.6, 3], [64, 31, 1.7, 1]] as const).map(([x, z, scale, n]) => ({ at: on(x, z, -0.12), yaw: x * 1.3, scale, n })));
props.push({ model: 'barrel_01', at: on(34.5, 27.5, 0.05), yaw: 0.3, dynamic: true }, { model: 'barrel_01', at: on(47.5, 18.5, 0.05), yaw: 1.2, dynamic: true });

const spec: World3DSpec = {
  cfg,
  // Towards the light of the torn roof.
  yaw: -Math.PI / 2,
  mood: { fog: '#1b2329', fogNear: 5, fogFar: 62, sun: '#8ea6c6', sunPower: 0.9, sky: 0.05, ambient: 0.22 },
  surface,
  rules: { timePenalty: 0.4, clock: 1.4 },
  terrain,
  worn: (x, z) => Math.max(1 - smoothstep(0.7, 2.4, trail(x, z)), x < HULL.x0 + 2 ? 1 - smoothstep(3, 9, Math.abs(z - MID)) : 0),
  boxes,
  skyline: [],
  barriers,
  props,
  rocks,
  trees: [[40, 18], [49.5, 37], [34, 35.5]].map(([x, z], i) => ({ at: on(x, z), scale: 1.1 + i * 0.1, seed: i + 2 })),
  pines,
  scatter: { grass: [[33, 58, 1, 44], [1, 30, 31, 44], [1, 30, 1, 13.5]], chips: [[7, 30, 16, 29], [31, 50, 10, 38], [1, 8, 14, 31]] },
  views: {
    meera: { yaw: 0.5 },
    breach: { look: 'none' },
    cargo: { yaw: 0.2 },
    console: { yaw: -Math.PI / 2, off: [2.2, 0, -0.4] },
    medkit: { yaw: Math.PI, off: [0, 0, 1.6] },
    flashlight: { look: 'locker', off: [0, 0, -0.8] },
    nav: { off: [0, 0, -0.4] },
    exit: { look: 'mast' },
    log_box: { yaw: -0.6 },
  },
  boards: [],
  glows,
};
export default spec;
