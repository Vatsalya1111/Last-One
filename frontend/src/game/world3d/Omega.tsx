import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MeshBasicMaterial, MeshStandardMaterial, type Group } from 'three';
import type { DisasterEngine } from '../engine/DisasterEngine';
import { CORE, CORE_SCALE, SHAFT, WATCHERS } from '../disasters/facility/world3d';
import { Orion, orionAtRest, type OrionState } from '../orion/Orion';
import { setDread } from '../../services/audio';
import type { Quality } from './quality';
import { player, useWorld } from './state';

const shell = new MeshStandardMaterial({ color: '#23282b', roughness: 0.5, metalness: 0.6 });
const DIM = new Color('#5a0d06');
const HOT = new Color('#ff2a14');

/** A camera on the wall with a red pupil. It turns towards the player, and brightens when they are close. */
function Watchers() {
  const root = useRef<Group>(null);
  const lenses = useMemo(() => WATCHERS.map(() => new MeshBasicMaterial({ toneMapped: false })), []);
  useEffect(() => () => lenses.forEach((m) => m.dispose()), [lenses]);
  useFrame(({ clock }, dt) => {
    root.current?.children.forEach((g, i) => {
      const [x, y, z] = WATCHERS[i];
      const d = Math.hypot(player.pos.x - x, player.pos.z - z);
      const yaw = Math.atan2(player.pos.x - x, player.pos.z - z);
      const pitch = Math.atan2(y - 1.5 - player.pos.y, d);
      const k = 1 - Math.exp(-3.5 * dt);
      g.rotation.y += Math.atan2(Math.sin(yaw - g.rotation.y), Math.cos(yaw - g.rotation.y)) * k;
      g.rotation.x += (pitch - g.rotation.x) * k;
      const near = Math.max(0, 1 - d / 13);
      lenses[i].color.copy(DIM).lerp(HOT, near * (0.8 + 0.2 * Math.sin(clock.elapsedTime * 3 + i)));
    });
  });
  return (
    <group ref={root}>
      {WATCHERS.map((at, i) => (
        <group key={i} position={at} rotation={[0, 0, 0, 'YXZ']}>
          <mesh material={shell} castShadow>
            <sphereGeometry args={[0.17, 18, 14]} />
          </mesh>
          <mesh material={shell} position={[0, 0, 0.13]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.1, 0.12, 0.12, 18]} />
          </mesh>
          <mesh material={lenses[i]} position={[0, 0, 0.193]}>
            <circleGeometry args={[0.055, 20]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** ORION in its shaft, still only a swarm around a light. It grows restless as the player comes closer. */
export function OmegaFacility({ engine, quality }: { engine: DisasterEngine; quality: Quality }) {
  const state = useRef<OrionState>(orionAtRest());
  const body = useRef<Group>(null);
  useEffect(() => () => setDread(null), []);
  useFrame(({ clock }) => {
    const d = Math.hypot(player.pos.x - CORE[0], player.pos.z - CORE[2]);
    // Nothing of it can be seen before the chamber is open.
    const open = engine.check({ flags: ['core_open'] });
    if (body.current) body.current.visible = open || player.pos.x > 52;
    const near = open ? Math.max(0, 1 - d / 20) : 0;
    const s = state.current;
    s.power = 0.45 + near * 0.6 + 0.08 * Math.sin(clock.elapsedTime * 1.3);
    s.rage = Math.max(0, near - 0.55) * 0.35;
    // Something like a face shows for a moment, and is gone.
    const t = clock.elapsedTime % 9;
    s.form = near > 0.25 ? 0.42 * Math.exp(-(((t - 5) / 0.9) ** 2)) : 0;
    if (!useWorld.getState().paused) setDread(near);
  });
  return (
    <>
      <Watchers />
      <group ref={body} position={CORE} rotation={[0, -Math.PI / 2, 0]} scale={CORE_SCALE}>
        <Orion state={state} count={quality.decoration ? 9000 : 4500} floor={(1.05 - CORE[1]) / CORE_SCALE} roof={(SHAFT - CORE[1]) / CORE_SCALE} />
      </group>
    </>
  );
}
