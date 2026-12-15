/** Movement rules of the 3D player. Pure functions: no three.js or physics here, so they can be unit tested. */

export type Gait = 'walk' | 'run' | 'sprint' | 'crouch' | 'swim';
export type Clip = 'idle' | 'walk' | 'run' | 'sprint' | 'crouchIdle' | 'crouchWalk' | 'jump' | 'fall' | 'land' | 'interact' | 'pickup' | 'hit' | 'death' | 'swim' | 'swimIdle' | 'kneel';

/** Metres per second. */
export const SPEED: Record<Gait, number> = { walk: 1.5, run: 4, sprint: 6.5, crouch: 1.2, swim: 1.7 };
export const GRAVITY = -19;
/** Reaches about 0.95 m. */
export const JUMP_SPEED = 6;
export const BODY = { radius: 0.3, standHalf: 0.58, crouchHalf: 0.28 };

export interface Keys {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
}

/** Unit direction on the ground (x, z) for the pressed keys, relative to where the camera looks. Yaw 0 looks along -Z. */
export function moveDirection(k: Keys, yaw: number): [number, number] {
  const f = Number(k.forward) - Number(k.back);
  const r = Number(k.right) - Number(k.left);
  const len = Math.hypot(f, r);
  if (!len) return [0, 0];
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return [(-s * f + c * r) / len, (-c * f - s * r) / len];
}

/** Radians per pixel of mouse movement at normal speed: the same in every mission, with the pointer captured or dragged. */
export const LOOK = { speed: 0.0022, spike: 180, up: -0.7, down: 1.25 };

/** Radians per second when turning with the arrow keys or the screen edge. */
export const TURN = 2;

/** Camera direction after a mouse movement. One event can't swing the view far: browsers report jumps after a slow frame. */
export function turnView(v: { yaw: number; pitch: number }, dx: number, dy: number, o: { speed: number; invertY: boolean }) {
  const limit = (d: number) => Math.max(-LOOK.spike, Math.min(LOOK.spike, d));
  const k = LOOK.speed * o.speed;
  return { yaw: v.yaw - limit(dx) * k, pitch: Math.min(LOOK.down, Math.max(LOOK.up, v.pitch + limit(dy) * k * (o.invertY ? -1 : 1))) };
}

export function pickGait(o: { moving: boolean; sprint: boolean; walk: boolean; crouched: boolean; canSprint: boolean }): Gait {
  if (o.crouched) return 'crouch';
  if (o.sprint && o.moving && o.canSprint) return 'sprint';
  return o.walk ? 'walk' : 'run';
}

/** Water above the feet, in metres, at which the survivor floats, and the depth they float at. */
export const SWIM = { start: 1.3, stop: 1.1, float: 1.2 };

/** Wading slows the legs: full speed on dry ground, 45% at chest height. */
export const wadeFactor = (depth: number) => 1 - 0.55 * Math.min(1, Math.max(0, depth / SWIM.start));

/** Move `value` towards `target` by at most `step`. */
export function approach(value: number, target: number, step: number) {
  return value < target ? Math.min(target, value + step) : Math.max(target, value - step);
}

/** Turn an angle towards another the short way round; frame-rate independent. */
export function turnTowards(from: number, to: number, rate: number, dt: number) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return from + d * (1 - Math.exp(-rate * dt));
}

/** Locomotion clip for the real (measured) speed, so the legs stop when a wall stops the body. */
export function locomotionClip(speed: number, crouched: boolean, airborne: boolean, rising: boolean): Clip {
  if (airborne) return rising ? 'jump' : 'fall';
  if (crouched) return speed > 0.2 ? 'crouchWalk' : 'crouchIdle';
  if (speed < 0.2) return 'idle';
  if (speed < 2.3) return 'walk';
  return speed < 5.2 ? 'run' : 'sprint';
}
