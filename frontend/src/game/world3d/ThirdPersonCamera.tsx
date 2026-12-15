import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import { Vector3 } from 'three';
import { player, shake, view } from './state';

const NO_TURN = { x: 0, y: 0, z: 0, w: 1 };
const SHOULDER = 0.42;

/** Over-the-shoulder camera. Sweeps a small ball through the level so it never ends up inside a wall. */
export function ThirdPersonCamera({ water }: { water?: (x: number, z: number) => number }) {
  const { world, rapier } = useRapier();
  const ball = useMemo(() => new rapier.Ball(0.18), [rapier]);
  const s = useRef({ height: 1.5, dist: view.distance, pivot: new Vector3(), side: new Vector3(), back: new Vector3(), end: new Vector3() });

  useFrame(({ camera, scene, clock }, dt) => {
    const c = s.current;
    const body = scene.getObjectByName('player');
    if (!body) return;
    // The interpolated model position, not the physics position, or fast refresh rates would stutter.
    body.getWorldPosition(c.pivot);
    const ease = 1 - Math.exp(-10 * dt);
    c.height += ((player.crouched ? 1.05 : player.swimming ? 1.35 : 1.52) - c.height) * ease;
    c.pivot.y += c.height;

    const flags = rapier.QueryFilterFlags.EXCLUDE_DYNAMIC | rapier.QueryFilterFlags.EXCLUDE_KINEMATIC | rapier.QueryFilterFlags.EXCLUDE_SENSORS;
    const clear = (from: Vector3, dir: Vector3, max: number) => world.castShape(from, NO_TURN, dir, ball, 0.02, max, true, flags)?.time_of_impact ?? max;

    const cp = Math.cos(view.pitch);
    c.side.set(Math.cos(view.yaw), 0, -Math.sin(view.yaw));
    c.pivot.addScaledVector(c.side, clear(c.pivot, c.side, SHOULDER));
    c.back.set(Math.sin(view.yaw) * cp, Math.sin(view.pitch), Math.cos(view.yaw) * cp);
    const free = clear(c.pivot, c.back, view.distance);
    // Pull in at once, ease back out.
    c.dist = free < c.dist ? free : c.dist + (free - c.dist) * (1 - Math.exp(-6 * dt));
    camera.position.copy(c.pivot).addScaledVector(c.back, c.dist);
    // Never below the surface: the water is only drawn from above.
    if (water) camera.position.y = Math.max(camera.position.y, water(camera.position.x, camera.position.z) + 0.25);
    camera.lookAt(c.end.copy(c.pivot).addScaledVector(c.back, -5));
    const tremble = (Math.min(1.2, shake.level) * 0.05 + shake.kick * 0.07) * shake.scale;
    if (tremble > 0.0005) {
      // Waves of unrelated speeds: irregular, but never a jump between two frames.
      const t = clock.elapsedTime;
      camera.position.x += (Math.sin(t * 31) + Math.sin(t * 47.3 + 1)) * 0.5 * tremble;
      camera.position.y += (Math.sin(t * 37.1 + 2) + Math.sin(t * 53.9)) * 0.5 * tremble;
      camera.rotateZ((Math.sin(t * 23.7) + Math.sin(t * 11.3 + 4)) * 0.16 * tremble);
      camera.rotateX(Math.sin(t * 29.3 + 1) * 0.12 * tremble);
    }
    // Pressed against a wall the camera would be inside the head.
    body.visible = c.dist > 0.55;
  });
  return null;
}
