import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { DisasterEngine } from '../engine/DisasterEngine';
import type { MapObject } from '../engine/types';
import { PX_PER_M } from '../engine/units';
import { useGame } from '../../store/gameStore';
import { input, player, useWorld } from './state';
import type { World3DSpec } from './spec';

/**
 * Drop, cover and hold on. The survivor gets under a table when the player presses E at one, before the quake as
 * well as during it, or when they choose it in the quake decision; then the engine decides when they may move again.
 * `useWorld.under` holds the table, whose collider is switched off meanwhile: it is too low to crawl under otherwise.
 */
export function useCover(engine: DisasterEngine, spec: World3DSpec) {
  const held = useRef(false);

  useEffect(() => {
    const under = (o: MapObject) => {
      player.warp = [o.x / PX_PER_M, spec.surface(o.x, o.y) + 0.06, o.y / PX_PER_M];
      input.crouch = true;
      // Facing out of the kneehole.
      player.facing = spec.views?.[o.id]?.yaw ?? 0;
      useWorld.setState({ under: o.id });
    };
    const off = engine.on('cover', (o) => under(o as MapObject));
    return off;
  }, [engine, spec]);

  useFrame(() => {
    if (engine.paused) return;
    const { under, set } = useWorld.getState();

    if (engine.holding && !held.current) {
      held.current = true;
      const { x, y } = engine.player;
      const tables = engine.cfg.objects.filter((o) => o.kind === 'cover');
      const wall = useGame.getState().progress.flags.includes('chose:quake:wall') && spec.brace?.(x, y);
      if (wall) {
        set({ under: null });
        player.warp = [wall.x / PX_PER_M, spec.surface(wall.x, wall.y) + 0.06, wall.y / PX_PER_M];
        input.crouch = true;
      } else if (!under && tables.length) {
        engine.interact(tables.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a)));
      }
    }
    if (!engine.holding && held.current) {
      held.current = false;
      if (!under) input.crouch = false;
    }

    if (!under || engine.holding || player.warp) return;
    const moves = input.forward || input.back || input.left || input.right || input.jump > 0 || input.interact > 0;
    if (!moves) {
      input.crouch = true;
      return;
    }
    // Back out on the side that is free.
    const o = engine.cfg.objects.find((c) => c.id === under)!;
    const [x, z] = [o.x / PX_PER_M, o.y / PX_PER_M];
    const yaw = spec.views?.[o.id]?.yaw ?? 0;
    const side = input.back ? -1 : 1;
    player.warp = [x + Math.sin(yaw) * 1.2 * side, spec.surface(o.x, o.y) + 0.06, z + Math.cos(yaw) * 1.2 * side];
    input.crouch = false;
    input.interact = 0;
    set({ under: null });
  });
}
