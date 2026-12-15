import { create } from 'zustand';
import type { Clip } from './motion';
import type { Vec3 } from './spec';

/** Per-frame values. Plain mutable data: going through React 60 times a second would be wasted work. */
export const player = {
  pos: { x: 0, y: 0, z: 0 },
  /** Set to move the player somewhere else on the next physics step. */
  warp: null as null | Vec3,
  /** World is paused: stand still instead of running on the spot. */
  frozen: false,
  swimming: false,
  /** Direction the body faces, radians. */
  facing: Math.PI,
  speed: 0,
  grounded: true,
  airborne: false,
  rising: false,
  crouched: false,
  /** One-off animation playing over the locomotion, with seconds left. */
  action: null as null | { clip: Clip; left: number; lock: boolean },
};

/** Trembling of the camera: steady shaking and single blows, 0 to about 1. `scale` softens both. */
export const shake = { level: 0, kick: 0, scale: 1 };

export const view = { yaw: 0, pitch: 0.16, distance: 3.4 };

export const input = {
  forward: false,
  back: false,
  left: false,
  right: false,
  sprint: false,
  walk: false,
  crouch: false,
  /** Seconds a jump press stays valid, so pressing just before landing still jumps. */
  jump: 0,
  /** Seconds an E press (or click) stays valid, so pressing just before reaching something still works. */
  interact: 0,
};
export const PRESS = 0.6;

/** Takes a pending press if there is something to use it on. A press made during a short animation waits for its end. */
export function takePress(reachable: boolean, busy: boolean, dt: number) {
  if (input.interact <= 0 || busy) return false;
  if (!reachable) {
    input.interact = Math.max(0, input.interact - dt);
    return false;
  }
  input.interact = 0;
  return true;
}

/** Let go of the mouse on purpose (opening a panel), without that counting as a pause. `capture` takes it back.
 *  `free` keeps the mouse with the interface while the world goes on, for talking to ORION. */
export const pointer = { expected: false, free: false, capture: () => {} };
export function releasePointer() {
  if (!document.pointerLockElement) return;
  pointer.expected = true;
  document.exitPointerLock();
}

export function releaseKeys() {
  Object.assign(input, { forward: false, back: false, left: false, right: false, sprint: false, jump: 0, interact: 0 });
}

interface WorldUI {
  ready: boolean;
  paused: boolean;
  stamina: number;
  exhausted: boolean;
  fps: number;
  /** Render resolution relative to the screen, 1 = native. */
  dpr: number;
  /** The mouse turns the camera. When false, the interface says how to take control. */
  captured: boolean;
  /** Id of the table the player is sheltering under. */
  under: string | null;
  /** Supply crate in reach. */
  near: string | null;
  searched: string[];
  tasks: { sprint: boolean; jump: boolean; crouch: boolean; roof: boolean };
  set: (p: Partial<Omit<WorldUI, 'set'>>) => void;
  done: (t: keyof WorldUI['tasks']) => void;
}

const fresh = { ready: false, paused: false, stamina: 100, exhausted: false, fps: 0, dpr: 1, captured: false, under: null, near: null, searched: [], tasks: { sprint: false, jump: false, crouch: false, roof: false } };

/** What the interface shows; changes a few times a second at most. */
export const useWorld = create<WorldUI>((set, get) => ({
  ...fresh,
  set,
  done: (t) => {
    if (!get().tasks[t]) set({ tasks: { ...get().tasks, [t]: true } });
  },
}));

export function resetWorld(spawn: Vec3, yaw = 0) {
  Object.assign(player, { pos: { x: spawn[0], y: spawn[1], z: spawn[2] }, warp: null, frozen: false, swimming: false, facing: Math.PI + yaw, speed: 0, grounded: true, airborne: false, rising: false, crouched: false, action: null });
  Object.assign(view, { yaw, pitch: 0.16, distance: 3.4 });
  releaseKeys();
  Object.assign(input, { walk: false, crouch: false });
  // The mouse may still be held from the mission before.
  useWorld.setState({ ...fresh, captured: useWorld.getState().captured });
}
