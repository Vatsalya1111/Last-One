/**
 * ORION's face as a surface: the relief of a gaunt human head, made of soft bumps and hollows. Units: the face is
 * about 2.6 high and 1.9 wide, looks along +Z, and its mouth lies at y = MOUTH. No three.js here, so it can be tested.
 */
export const MOUTH = -0.56;
export const EYE = { x: 0.345, y: 0.16, z: 0.6 };
/** Outline of the head: half width and the two half heights. */
const HALF = { x: 0.96, top: 1.3, bottom: 1.32 };

const bump = (v: number, at: number, width: number) => Math.exp(-(((v - at) / width) ** 2));

/** Depth of the face at a point, or null outside its outline. */
export function relief(x: number, y: number): number | null {
  const a = Math.abs(x);
  // The jaw is narrower than the skull.
  const w = HALF.x * (y < -0.2 ? 1 - 0.34 * ((-0.2 - y) / 1.12) ** 1.5 : 1);
  const h = y > 0 ? HALF.top : HALF.bottom;
  const r = (x / w) ** 2 + (y / h) ** 2;
  if (r >= 1) return null;
  let z = 0.92 * Math.sqrt(1 - r) ** 0.82;
  // Brow, eye sockets, temples
  z += 0.1 * bump(y, 0.4, 0.1) * bump(a, 0.34, 0.26);
  z -= 0.3 * bump(a, EYE.x, 0.17) * bump(y, EYE.y, 0.125);
  z -= 0.08 * bump(a, 0.82, 0.14) * bump(y, 0.45, 0.25);
  // Nose: a ridge that grows towards the tip, with wings
  const down = Math.min(1, Math.max(0, (0.34 - y) / 0.52));
  const tip = y < -0.2 ? Math.exp(-(((y + 0.2) / 0.06) ** 2)) : 1;
  z += (0.06 + 0.25 * down) * tip * (y < 0.42 ? 1 : 0) * Math.exp(-((x / (0.075 + 0.06 * down)) ** 2));
  z += 0.08 * bump(a, 0.14, 0.055) * bump(y, -0.17, 0.06);
  // Cheekbones over hollow cheeks
  z += 0.09 * bump(a, 0.56, 0.17) * bump(y, -0.08, 0.12);
  z -= 0.17 * bump(a, 0.5, 0.17) * bump(y, -0.44, 0.22);
  // Lips, the dip above them, and the chin
  z += 0.1 * bump(x, 0, 0.27) * (bump(y, MOUTH + 0.075, 0.055) + bump(y, MOUTH - 0.085, 0.06));
  z -= 0.035 * bump(x, 0, 0.05) * bump(y, MOUTH + 0.2, 0.07);
  z += 0.13 * bump(x, 0, 0.24) * bump(y, -1.02, 0.15);
  return z;
}

export interface Piece {
  at: [number, number, number];
  normal: [number, number, number];
  size: number;
  /** 0 to 1: how far the piece moves down when the mouth opens. */
  jaw: number;
}

/** Same numbers every time, so ORION always has the same face. */
export function random(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Pieces that cover the face: small around the eyes and mouth, larger towards the edge, where some are missing. */
export function pieces(count: number): Piece[] {
  const rnd = random(90210);
  const out: Piece[] = [];
  const e = 0.012;
  for (let tries = 0; out.length < count && tries < count * 12; tries++) {
    const x = (rnd() * 2 - 1) * HALF.x;
    const y = rnd() * (HALF.top + HALF.bottom) - HALF.bottom;
    const z = relief(x, y);
    const [zx, zy] = [relief(x + e, y), relief(x, y + e)];
    if (z === null || zx === null || zy === null) continue;
    const a = Math.abs(x);
    const fine = Math.max(bump(a, EYE.x, 0.28) * bump(y, EYE.y, 0.24), bump(x, 0, 0.36) * bump(y, MOUTH, 0.24), bump(x, 0, 0.2) * bump(y, 0, 0.36));
    // Keep more candidates where they are small.
    if (rnd() > 0.42 + fine * 0.6) continue;
    const edge = (x / HALF.x) ** 2 + (y / (y > 0 ? HALF.top : HALF.bottom)) ** 2;
    if (edge > 0.7 && rnd() < (edge - 0.7) * 2.6) continue;
    // Worn away: cracks from the left temple to the cheek, and a few small holes
    const crack = Math.abs(y - 0.62 + (x + 0.2) * 0.9 + 0.09 * Math.sin(x * 23) + 0.04 * Math.sin(x * 51));
    if (x > -0.2 && crack < 0.022) continue;
    const branch = Math.abs(x - 0.62 + (y - 0.1) * 0.35 + 0.05 * Math.sin(y * 21));
    if (y < 0.1 && y > -0.75 && branch < 0.014) continue;
    if (fine < 0.25 && Math.sin(x * 9.3 + y * 5.1) + Math.sin(y * 13.7 - x * 4.2) + Math.sin(x * 21 + 2) * 0.5 > 1.72) continue;
    // The eyes themselves, and the gap between the lips, stay open.
    if (((a - EYE.x) / 0.135) ** 2 + ((y - EYE.y) / 0.07) ** 2 < 1) continue;
    if (a < 0.31 && Math.abs(y - MOUTH) < 0.014 * (1 - (a / 0.31) ** 2) + 0.004) continue;
    const [dx, dy] = [(zx - z) / e, (zy - z) / e];
    const l = Math.hypot(dx, dy, 1);
    const below = y < MOUTH ? Math.min(1, (MOUTH - y) / 0.05) : 0;
    out.push({
      at: [x, y, z],
      normal: [-dx / l, -dy / l, 1 / l],
      size: (0.062 - 0.034 * fine) * (0.7 + rnd() * 0.65),
      // The jaw swings from its joints beside the ears, so the middle moves most.
      jaw: below * (1 - 0.55 * Math.min(1, a / 0.85) ** 2),
    });
  }
  return out;
}

/**
 * How far the mouth is open at a moment of speech, 0 to 1. Syllables come about five times a second; `word` is the
 * time since the last word began, when the browser reports it, and makes the mouth open on the beat.
 */
export function mouthAt(t: number, word: number | null) {
  const syllable = Math.abs(Math.sin(t * 9.1)) * 0.6 + Math.abs(Math.sin(t * 14.7 + 1.3)) * 0.4;
  const rest = Math.sin(t * 2.3) + Math.sin(t * 3.7 + 2) < -1.25 ? 0.15 : 1;
  const beat = word === null ? 0 : Math.exp(-word * 7) * 0.5;
  return Math.min(1, (0.12 + syllable * 0.7) * rest + beat);
}
