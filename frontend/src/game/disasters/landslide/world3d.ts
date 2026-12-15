/**
 * The mountain trail in 3D. Metres: X = map x / 20 (east), Z = map y / 20 (south), Y up.
 *
 * The whole slope falls from north to south. A gully cuts through it west of the river: that is the
 * slide path. Mud fills the gully from the top down to the line the engine calls hazardY(), and how
 * deep it is at your feet comes from the shape of the ground, so the gully's sides stay dry.
 */
import { building, type Box, type Prop, type Surface } from '../../world3d/level';
import type { Vec3, World3DSpec } from '../../world3d/spec';
import { makeTerrain, smoothstep } from '../../world3d/terrain';
import { PX_PER_M } from '../../engine/units';
import cfg from './config';

const M = 1 / PX_PER_M;
const W = cfg.world.w * M;
const D = cfg.world.h * M;
const area = cfg.hazard.area!;
const GULLY = { x: (area.x + area.w / 2) * M, half: (area.w / 2) * M };
export const RIVER = { x0: 1150 * M, x1: 1260 * M, deep: 2.8 };
export const WEIR = { z0: 1150 * M, z1: 1230 * M };
export const BRIDGE_Z = 650 * M;

/** The slope without the channels cut into it. */
const slope = (x: number, z: number) => {
  let h = (D - z) * 0.08 + 0.22 * Math.sin(x * 0.21 + 1) * Math.cos(z * 0.17) + 0.07 * Math.sin(x * 0.7 + z * 0.5);
  // The valley around the map: steep above, falling away below, rising to the sides.
  if (z < 0) h += -z * 0.5 + Math.sin(x * 0.16) * Math.min(3, -z * 0.15);
  if (z > D) h -= (z - D) * 0.42;
  if (x < 0) h += -x * 0.5;
  if (x > W) h += (x - W) * 0.55;
  return h;
};
const gully = (x: number, z: number) => {
  const u = (x - GULLY.x) / GULLY.half;
  return Math.abs(u) < 1 ? 1.6 * (1 - u * u) ** 2 * (1 - smoothstep(51, 58, z)) : 0;
};
const river = (x: number) => RIVER.deep * (1 - smoothstep(0.72, 1.15, Math.abs(x - (RIVER.x0 + RIVER.x1) / 2) / ((RIVER.x1 - RIVER.x0) / 2)));

export const terrain = makeTerrain((x, z) => slope(x, z) - gully(x, z) - river(x), [-45, 155, -55, 105], 1);
export const weirTop = slope(RIVER.x0 - 0.5, WEIR.z0) + 0.05;

/** The bunker under the hatch: a room of its own, built beyond the edge of the map. */
const ROOM = { x0: 5, x1: 14, z0: 146, z1: 152, h: 2.7 };
const inRoom = (x: number, z: number) => x > ROOM.x0 - 2 && x < ROOM.x1 + 2 && z > ROOM.z0 - 2 && z < ROOM.z1 + 2;

function surface(px: number, py: number) {
  const [x, z] = [px * M, py * M];
  if (inRoom(x, z)) return 0;
  // Over the river, "the ground" is the height of its banks; the weir is the only place to stand.
  if (x > RIVER.x0 - 0.5 && x < RIVER.x1 + 0.5) return z > WEIR.z0 && z < WEIR.z1 ? weirTop : slope(x, z);
  return terrain.at(x, z);
}
/** River surface, well below the banks. */
export const riverLevel = (z: number) => slope((RIVER.x0 + RIVER.x1) / 2, z) - 1.25;

const THICK = 0.95;
/** Front of the mud in metres. It reaches a little less far at the sides than in the middle. */
export const mudFront = (hazard: number) => (area.y + (cfg.hazard.toY! - cfg.hazard.fromY!) * (hazard / 100)) * M;
/** Top of the mud. Below the ground where there is none. */
export function mudTop(hazard: number, x: number, z: number) {
  const floor = slope(GULLY.x, z) - gully(GULLY.x, z);
  if (Math.abs(x - GULLY.x) >= GULLY.half) return -Infinity;
  const behind = mudFront(hazard) - 0.5 + 0.5 * Math.sin(x * 0.9) * Math.cos(x * 0.37) - z;
  if (hazard <= 0 || behind <= 0) return floor - 0.4;
  // A steep, swollen head with the flow levelling out behind it.
  return floor + THICK * Math.sqrt(Math.min(1, behind / 2)) * (1 + 0.22 * Math.exp(-(((behind - 2.6) / 1.8) ** 2)));
}

const block = (m: Surface, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, extra: Partial<Box> = {}): Box => ({
  m,
  size: [x1 - x0, y1 - y0, z1 - z0],
  at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  ...extra,
});
const ground = (x: number, z: number) => surface(x * PX_PER_M, z * PX_PER_M);
const on = (x: number, z: number, up = 0): Vec3 => [x, ground(x, z) + up, z];

const boxes: Box[] = [];
const barriers: World3DSpec['barriers'] = [];
const props: Prop[] = [];
const rocks: World3DSpec['rocks'] = [];
const boards: World3DSpec['boards'] = [];
const glows: World3DSpec['glows'] = [];

for (const [i, w] of cfg.walls.entries()) {
  const [x0, x1, z0, z1] = [w.x * M, (w.x + w.w) * M, w.y * M, (w.y + w.h) * M];
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const g = ground(cx, cz);
  if (w.id === 'weir') barriers.push({ id: w.id, while: w.activeWhen, kind: 'rubble', box: block('rock', x0, x1, weirTop, weirTop + 1.7, z0 + 0.1, z1 - 0.1) });
  else if (w.style === 'water') boxes.push(block('trim', x0, x1, -4, 16, z0, z1, { hidden: true }));
  else if (w.style === 'building') {
    boxes.push(...building({ x: cx, z: cz, w: x1 - x0, d: z1 - z0, h: 7, m: 'concrete', faces: [], base: g, dig: 2 }));
    if (w.label) boards.push({ text: w.label, at: [x0 - 0.14, g + 5, z1 - 3], yaw: -Math.PI / 2, width: 5 });
  } else if (w.style === 'cliff') {
    const west = cx < W / 2;
    boxes.push(block('rock', x0 + 0.5, x1 - 0.5, g - 2, g + (west ? 3 : 4.4), z0 + 0.4, z1 - 0.4, { rot: [0, 0.03, 0] }), block('rock', x0, x1, g - 2, g + 6, z0, z1, { hidden: true }));
    // Rock faces on the sides the player sees.
    const n = Math.max(2, Math.round((z1 - z0) / 4));
    for (let k = 0; k < n; k++) {
      const z = z0 + ((k + 0.5) * (z1 - z0)) / n;
      for (const side of west ? [-1, 1] : [-1, 1]) {
        const x = side < 0 ? x0 + 0.5 : x1 - 0.5;
        props.push({ model: 'rock_face_01', at: [x, ground(x, z) - 0.5, z], yaw: side * (Math.PI / 2) + (k % 2) * 0.3 - 0.15, scale: (west ? 0.95 : 1.15) + (k % 2) * 0.2, ghost: true });
      }
    }
  } else {
    boxes.push(block('rock', x0, x1, g - 1, g + 2.2, z0, z1, { hidden: true }));
    const n = Math.max(2, Math.round((x1 - x0) / 2.4));
    for (let k = 0; k < n; k++)
      for (const s of [-1, 1]) {
        const [x, z] = [x0 + ((k + 0.5) * (x1 - x0)) / n, cz + (s * (z1 - z0)) / 4];
        rocks.push({ at: on(x, z, -0.25), yaw: i + k * 2.1 + s, scale: 2.1 + ((k + i) % 3) * 0.25, n: (k * 2 + i + (s > 0 ? 3 : 0)) % 6 });
      }
  }
}

// ------------------------------------------------------------------- river
// The weir: a stone dam up to the height of the banks, with blocks along its edges.
boxes.push(
  block('rock', RIVER.x0 - 0.9, RIVER.x1 + 0.9, weirTop - 4, weirTop, WEIR.z0, WEIR.z1),
  ...Array.from({ length: 9 }, (_, i) => [WEIR.z0 + 0.05, WEIR.z1 - 0.05].map((z, s): Box => ({ m: 'concrete', size: [0.62, 0.5, 0.5], at: [RIVER.x0 - 0.3 + i * 0.76, weirTop - 0.08, z], rot: [0, (i + s) * 0.4, 0.03 * i], ghost: true }))).flat(),
);
// Rope guard along both banks, with a gap at the bridge and the weir.
for (const x of [RIVER.x0 - 0.15, RIVER.x1 + 0.15]) {
  for (let z = 1; z < D - 3; z += 2.6) {
    const [a, b] = [z, z + 2.6];
    if ((b > BRIDGE_Z - 1.2 && a < BRIDGE_Z + 1.2) || (b > WEIR.z0 - 0.2 && a < WEIR.z1 + 0.2)) continue;
    const [ya, yb] = [slope(x, a), slope(x, b)];
    boxes.push(block('boards', x - 0.06, x + 0.06, ya - 1.6, ya + 1, a - 0.06, a + 0.06, { ghost: true }), block('boards', x - 0.06, x + 0.06, yb - 1.6, yb + 1, b - 0.06, b + 0.06, { ghost: true }));
    for (const up of [0.5, 0.9]) boxes.push({ m: 'paint', size: [0.035, 0.035, Math.hypot(2.6, yb - ya)], at: [x, (ya + yb) / 2 + up - 0.06, (a + b) / 2], rot: [-Math.atan2(yb - ya, 2.6), 0, 0], ghost: true });
  }
}

// ---------------------------------------------------------------- overhang
{
  const h = cfg.highGround[0];
  const [x0, x1, z0, z1] = [h.x * M, (h.x + h.w) * M, h.y * M, (h.y + h.h) * M];
  const g = ground((x0 + x1) / 2, (z0 + z1) / 2);
  boxes.push(
    { m: 'rock', size: [x1 - x0 + 2, 1.5, z1 - z0 + 1.6], at: [(x0 + x1) / 2, g + 3.7, (z0 + z1) / 2 - 0.4], rot: [-0.1, 0.04, 0.05] },
    block('rock', x0 - 0.5, x1 + 0.2, g - 1, g + 4, z0 - 1.4, z0 - 0.2),
  );
  for (const [x, z, yaw, s] of [[x0 + 1.4, z0 - 0.3, 0.1, 0.95], [x1 - 1.4, z0 - 0.2, -0.15, 1], [(x0 + x1) / 2, z0 - 1.6, Math.PI, 1.2]]) props.push({ model: 'rock_face_01', at: [x, ground(x, z) - 0.4, z], yaw, scale: s, ghost: true });
  rocks.push({ at: on(x1 - 0.2, z1 - 0.8, -0.3), yaw: 1, scale: 1.8, n: 1 }, { at: on(x1 - 0.3, z0 + 1.4, -0.3), yaw: 3, scale: 2.4, n: 4 }, { at: [(x0 + x1) / 2 + 1, g + 4.3, z0 + 1], yaw: 2, scale: 2.8, n: 0 }, { at: [x0 + 1.2, g + 4.3, z0 + 3], yaw: 5, scale: 2.2, n: 3 });
}

// ------------------------------------------------------------ outpost, OMEGA
{
  const [x, z] = [85.4, 29];
  const g = ground(x, z);
  boxes.push(
    block('boards', x - 1.5, x + 1.5, g - 0.6, g + 2.5, z - 1.3, z + 1.3), { m: 'trim', size: [3.6, 0.12, 3.2], at: [x, g + 2.65, z], rot: [0.12, 0, 0], ghost: true },
    block('trim', x - 0.45, x + 0.45, g, g + 2, z + 1.28, z + 1.34, { ghost: true }),
    // Sensor mast
    block('trim', x + 2.2, x + 2.32, g - 0.5, g + 7, z, z + 0.12), block('trim', x + 1.6, x + 2.9, g + 6, g + 6.06, z + 0.03, z + 0.09, { ghost: true }), block('glass', x + 1.75, x + 2.75, g + 4.4, g + 5, z + 0.12, z + 0.16, { ghost: true }),
  );
}
glows.push({ color: '#ffb765', size: [0.14, 0.1, 0.1], at: [85.4, ground(85.4, 29) + 2.3, 30.42], light: 12, out: [0, -0.1, 0.5] }, { color: '#ff3a2a', size: [0.1, 0.1, 0.1], at: [87.66, ground(85.4, 29) + 7.05, 29.06] });
const GATE = { x: 106, z0: 29, z1: 36 };
{
  const g = ground(GATE.x, 32.5);
  const cz = (GATE.z0 + GATE.z1) / 2;
  boxes.push(
    // Front wall, recessed blast door, frame and apron
    block('concrete', GATE.x, W + 2, g - 1.5, g + 8.2, GATE.z0 - 0.5, GATE.z1 + 0.5),
    block('trim', GATE.x - 0.5, GATE.x, g - 0.5, g + 5.2, cz - 3, cz - 2.4, { ghost: true }), block('trim', GATE.x - 0.5, GATE.x, g - 0.5, g + 5.2, cz + 2.4, cz + 3, { ghost: true }),
    block('trim', GATE.x - 0.5, GATE.x, g + 4.6, g + 5.2, cz - 3, cz + 3, { ghost: true }),
    ...[-1.2, 1.2].map((o) => block('glass', GATE.x - 0.12, GATE.x, g - 0.5, g + 4.6, cz + o - 1.17, cz + o + 1.17, { ghost: true })),
    ...[0.9, 2.1, 3.3].map((y) => block('trim', GATE.x - 0.2, GATE.x - 0.1, g + y, g + y + 0.12, cz - 2.4, cz + 2.4, { ghost: true })),
    { m: 'concrete', size: [7, 0.4, 6.4], at: [GATE.x - 3.4, g - 0.14, cz], rot: [0.08, 0, 0], ghost: true },
  );
  for (const o of [-2.7, 2.7]) glows.push({ color: '#ff3a2a', size: [0.06, 3.6, 0.08], at: [GATE.x - 0.54, g + 2.5, cz + o], light: 14, out: [-1.2, 0, 0] });
  glows.push({ color: '#ffd9a0', size: [0.08, 0.1, 3], at: [GATE.x - 0.54, g + 5.35, cz], light: 22, out: [-1.6, 0, 0] });
  boards.push({ text: { en: 'OMEGA', hi: 'OMEGA' }, at: [GATE.x - 0.54, g + 5.9, cz], yaw: -Math.PI / 2, width: 4 });
}

// ------------------------------------------------------------------ bunker
{
  const { x0, x1, z0, z1, h } = ROOM;
  const t = 0.5;
  boxes.push(
    block('concrete', x0 - t, x1 + t, -0.6, 0, z0 - t, z1 + t), block('concrete', x0 - t, x1 + t, h, h + 0.6, z0 - t, z1 + t),
    block('concrete', x0 - t, x0, 0, h, z0 - t, z1 + t), block('concrete', x1, x1 + t, 0, h, z0 - t, z1 + t),
    block('concrete', x0, x1, 0, h, z0 - t, z0), block('concrete', x0, x1, 0, h, z1, z1 + t),
    // Beams and a pipe under the ceiling
    ...[7, 9.5, 12].map((x) => block('trim', x - 0.1, x + 0.1, h - 0.2, h, z0, z1, { ghost: true })), block('trim', x0, x1, h - 0.34, h - 0.26, z0 + 0.2, z0 + 0.28, { ghost: true }),
    // Two-storey bunks along the north wall, and one against the west wall
    ...[[5.9, 7.9], [8.1, 10.1], [10.3, 12.3]].flatMap(([a, b]) => [
      ...[0.42, 1.5].flatMap((y) => [block('boards', a, b, y - 0.06, y, z0 + 0.02, z0 + 0.95, { ghost: true }), block('lining', a + 0.05, b - 0.05, y, y + 0.1, z0 + 0.05, z0 + 0.9, { ghost: true }), block('paint', a + 0.1, a + 0.5, y + 0.1, y + 0.19, z0 + 0.15, z0 + 0.8, { ghost: true })]),
      ...[a, b].flatMap((x) => [z0 + 0.04, z0 + 0.92].map((z) => block('trim', x - 0.03, x + 0.03, 0, 1.95, z - 0.03, z + 0.03, { ghost: true }))),
      block('trim', a, b, 0, 1.6, z0, z0 + 0.95, { hidden: true }),
    ]),
    // Table with a radio that was switched off on purpose, stools, shelves with empty tins
    block('boards', 7.6, 10.6, 0.72, 0.78, z1 - 1.05, z1 - 0.2), block('trim', 7.7, 7.78, 0, 0.72, z1 - 1, z1 - 0.25), block('trim', 10.42, 10.5, 0, 0.72, z1 - 1, z1 - 0.25),
    block('trim', 8.3, 8.75, 0.78, 1.02, z1 - 0.6, z1 - 0.3, { ghost: true }), block('glass', 8.34, 8.55, 0.84, 0.96, z1 - 0.62, z1 - 0.6, { ghost: true }),
    ...[7.2, 11].map((x) => block('boards', x - 0.17, x + 0.17, 0, 0.45, z1 - 1.1, z1 - 0.76)),
    ...[0.5, 1.1, 1.7].flatMap((y) => [block('boards', x0, x0 + 0.35, y - 0.04, y, 149, 151.4, { ghost: true }), ...[149.2, 149.5, 150.1, 150.9].map((z, i) => block(i % 2 ? 'scorch' : 'paint', x0 + 0.08, x0 + 0.22, y, y + 0.14, z - 0.06, z + 0.06, { ghost: true }))]),
    block('trim', x0, x0 + 0.35, 0, 1.8, 149, 151.4, { hidden: true }),
    // Thirty-one days, counted on the wall
    ...Array.from({ length: 31 }, (_, i) => {
      const [g, k] = [Math.floor(i / 5), i % 5];
      const x = 8.1 + g * 0.5;
      return k === 4 ? { m: 'paint' as const, size: [0.42, 0.018, 0.01] as Vec3, at: [x + 0.14, 1.62, z1 - 0.006] as Vec3, rot: [0, 0, 0.5] as Vec3, ghost: true } : block('paint', x + k * 0.08, x + k * 0.08 + 0.018, 1.5, 1.74, z1 - 0.012, z1, { ghost: true });
    }),
    // Ladder up to the hatch
    ...[148.75, 149.25].map((z) => block('trim', x1 - 0.2, x1 - 0.14, 0, h, z - 0.03, z + 0.03, { ghost: true })), ...Array.from({ length: 8 }, (_, i) => block('trim', x1 - 0.19, x1 - 0.15, 0.3 + i * 0.32, 0.34 + i * 0.32, 148.75, 149.25, { ghost: true })),
    block('scorch', x1 - 1.1, x1 - 0.1, h - 0.03, h + 0.01, 148.5, 149.5, { ghost: true }),
  );
  glows.push({ color: '#ffc987', size: [0.5, 0.06, 0.16], at: [9.5, h - 0.26, 149.4], light: 9, out: [0, -0.35, 0] }, { color: '#ff3a2a', size: [0.06, 0.06, 0.06], at: [x1 - 0.03, 2.2, 148.4] });
}
/** Moves an object of the map to a place in the bunker. */
const inBunker = (id: string, x: number, z: number, up = 0): Vec3 => {
  const o = cfg.objects.find((b) => b.id === id)!;
  return [x - o.x * M, up, z - o.y * M];
};
const HATCH = cfg.objects.find((o) => o.id === 'shelter')!;

// ------------------------------------------------------------------- edges
const wall = (x0: number, x1: number, z0: number, z1: number) => block('trim', x0, x1, -8, 40, z0, z1, { hidden: true });
boxes.push(wall(-1, 0.4, -2, D + 2), wall(W - 0.4, W + 1, -2, D + 2), wall(-1, W + 1, -1, 0.5), wall(-1, W + 1, D - 0.5, D + 1));

// ------------------------------------------------------------------ forest
/** Trails: kept free of trees, and worn into the ground by the terrain shader. */
export const TRAILS: [number, number][][] = [
  [[0, 33], [7, 32.5], [15, 31.5], [24, 32.5], [35, 33], [46, 32.5], [57.5, 32.5]],
  [[15, 31.5], [13.5, 42], [13, 52], [22, 56], [38, 58.5], [50, 59.5], [57, 59.5]],
  [[63, 59.5], [70, 55], [74, 46], [80, 37], [90, 33], [104, 32.5]],
  [[63.5, 32.5], [72, 33], [80, 37]],
];
export function trailDistance(x: number, z: number) {
  let best = Infinity;
  for (const line of TRAILS)
    for (let i = 1; i < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i - 1], line[i]];
      const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
      best = Math.min(best, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)));
    }
  return best;
}
const inside = (x: number, z: number) => x > 0 && x < W && z > 0 && z < D;
function roomForTree(x: number, z: number) {
  if (Math.abs(x - GULLY.x) < GULLY.half + 1 && z < 58) return false;
  if (x > RIVER.x0 - 2 && x < RIVER.x1 + 2) return false;
  if (!inside(x, z)) return z < D + 34 && !(x > GATE.x - 2 && x < W + 10 && z > 15 && z < 50);
  if (trailDistance(x, z) < 3) return false;
  if (cfg.objects.some((o) => Math.hypot(o.x * M - x, o.y * M - z) < 3.4)) return false;
  // Open ground around the overhang and where decisions put the player down.
  if ((x > 15 && x < 28 && z > 42 && z < 54) || (x > 80 && x < 90 && z > 25 && z < 35)) return false;
  return !cfg.walls.some((w) => x > w.x * M - 1.6 && x < (w.x + w.w) * M + 1.6 && z > w.y * M - 1.6 && z < (w.y + w.h) * M + 1.6);
}
const pines: NonNullable<World3DSpec['pines']> = [];
{
  // Fixed pseudo-random spots, the same on every visit.
  let s = 4217;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let tries = 0; tries < 9000 && pines.length < 430; tries++) {
    const [x, z] = [-32 + rnd() * 174, -42 + rnd() * 138];
    const solid = inside(x, z);
    if (!roomForTree(x, z) || pines.some((p) => Math.hypot(p.at[0] - x, p.at[2] - z) < (solid ? 4.2 : 3.2))) continue;
    pines.push({ at: [x, terrain.at(x, z) - 0.15, z], scale: 0.75 + rnd() * 0.65, solid });
  }
}
rocks.push(...([[10, 27, 1.3, 2], [21, 36.5, 1.5, 0], [5, 44, 1.4, 3], [24.8, 24, 1.8, 5], [49, 26, 1.7, 1], [53.5, 43, 1.4, 4], [47.5, 49, 1.2, 2], [67, 24, 1.8, 0], [70, 41, 1.6, 3], [77, 52, 1.4, 5], [88, 39.5, 1.3, 1], [66, 12, 1.9, 4]] as const).map(([x, z, scale, n]) => ({ at: on(x, z, -0.12), yaw: x * 1.7, scale, n })));

const spec: World3DSpec = {
  cfg,
  // Along the trail.
  yaw: -Math.PI / 2,
  mood: { fog: '#394245', fogNear: 3, fogFar: 46, sun: '#93a7b5', sunPower: 0.75, sky: 0.09, ambient: 0.3 },
  surface,
  water: mudTop,
  // Slower than in 2D, like the survivor. Mud above the knees (0.55 m) is deadly.
  rules: { rate: 1, timePenalty: 0.5, drain: 3, deep: 0.55, clock: 1.6 },
  terrain,
  worn: (x, z) => 1 - smoothstep(0.7, 2.1, trailDistance(x, z)),
  boxes,
  skyline: [],
  barriers,
  props,
  rocks,
  trees: [],
  pines,
  scatter: { grass: [[1, 25, 2, 63], [46.5, 56.5, 2, 63], [64, 94, 2, 63]], chips: [[27, 44, 4, 54], [64, 94, 10, 60], [2, 24, 28, 37]] },
  views: {
    bridge: { look: 'none' },
    weir_obj: { look: 'none' },
    cave: { look: 'none' },
    omega: { look: 'mast' },
    outpost: { yaw: -0.5 },
    shelter: { yaw: 0.4 },
    bunker_note: { off: inBunker('bunker_note', 9.3, ROOM.z1 - 0.7, 0.78), look: 'note' },
    bunker_kit: { off: inBunker('bunker_kit', 10.1, ROOM.z1 - 0.6, 0.78), look: 'kit' },
    bunk: { off: inBunker('bunk', 6.9, ROOM.z0 + 0.7), look: 'none' },
    bunker_exit: { off: inBunker('bunker_exit', ROOM.x1 - 0.3, 149), look: 'none' },
  },
  passages: {
    shelter: { to: [ROOM.x1 - 1.3, 0.06, 149], yaw: Math.PI / 2, enter: 'in_bunker' },
    bunker_exit: { to: on(HATCH.x * M + 1.7, HATCH.y * M, 0.06), yaw: 0, leave: 'in_bunker' },
  },
  indoors: (x, z) => (inRoom(x, z) ? { x: HATCH.x, y: HATCH.y } : null),
  boards,
  glows,
};
export default spec;
