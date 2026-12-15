import type { WorldRules } from '../engine/DisasterEngine';
import { PX_PER_M } from '../engine/units';
import crashsite from '../disasters/crashsite/world3d';
import earthquake from '../disasters/earthquake/world3d';
import facility from '../disasters/facility/world3d';
import flood from '../disasters/flood/world3d';
import landslide from '../disasters/landslide/world3d';
import { can3D } from './capability';
import { player, useWorld } from './state';
import type { Vec3, World3DSpec } from './spec';

/** Missions that exist in 3D. The others use the 2D scene. */
const WORLDS: Partial<Record<string, World3DSpec>> = { crashsite, flood, earthquake, landslide, facility };

export const worldFor = (id: string | undefined, wanted: boolean) => (id && wanted && can3D() ? (WORLDS[id] ?? null) : null);

/** Water or mud that only reaches the ankles doesn't count. */
const ANKLE = 0.15;

/** Engine rules for a 3D world: real depth at the player's feet, and cover means being under a table. `hazard` is read when asked. */
export function worldRules(spec: World3DSpec, hazard: () => number): WorldRules {
  const { water } = spec;
  return {
    ...spec.rules,
    rooms: !!spec.passages,
    cover: () => useWorld.getState().under !== null,
    depth:
      water &&
      (() => {
        const d = water(hazard(), player.pos.x, player.pos.z) - player.pos.y;
        return d > ANKLE ? d : 0;
      }),
  };
}

export const spawnPoint = (spec: World3DSpec, spawn: { x: number; y: number }): Vec3 => [spawn.x / PX_PER_M, spec.surface(spawn.x, spawn.y) + 0.06, spawn.y / PX_PER_M];
