import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { PointLight, SpotLight } from 'three';
import type { DisasterEngine } from '../engine/DisasterEngine';
import { setRiver, sfx } from '../../services/audio';
import { PX_PER_M } from '../engine/units';
import { flash } from './Environment';
import { player, view } from './state';

/** Lightning with thunder a moment later. Strikes more often once the flood is under way. */
export function Storm({ engine }: { engine: DisasterEngine }) {
  const s = useRef({ next: 9, strike: -1 });
  useEffect(() => () => void (flash.level = 0), []);
  useFrame((_, delta) => {
    const c = s.current;
    if (engine.paused) {
      flash.level = 0;
      return;
    }
    const dt = Math.min(delta, 0.1);
    c.next -= dt;
    if (c.next <= 0) {
      c.next = (engine.hazardActive ? 7 : 12) + Math.random() * 12;
      c.strike = 0;
      setTimeout(() => !engine.paused && sfx('thunder'), 500 + Math.random() * 1800);
    }
    if (c.strike < 0) return;
    c.strike += dt;
    // Two soft peaks in half a second: a flicker, not a strobe.
    const t = c.strike;
    flash.level = Math.max(Math.exp(-((t - 0.06) ** 2) / 0.0012) * 0.7, Math.exp(-((t - 0.26) ** 2) / 0.008));
    if (t > 0.7) {
      c.strike = -1;
      flash.level = 0;
    }
  });
  return null;
}

/** The flood gets louder as its edge comes closer. */
export function FloodSound({ engine }: { engine: DisasterEngine }) {
  const timer = useRef(0);
  useEffect(() => () => setRiver(null), []);
  useFrame((_, dt) => {
    timer.current += dt;
    if (timer.current < 0.25) return;
    timer.current = 0;
    const edge = (engine.hazardY() ?? Infinity) / PX_PER_M;
    const away = Math.max(0, edge - player.pos.z);
    setRiver(engine.paused ? 0 : Math.max(0.05, 1 - away / 22) * (engine.hazardActive ? 1 : 0.4));
  });
  return null;
}

/** Flashlight and flare, following the player and the camera direction. */
export function PlayerLights({ engine }: { engine: DisasterEngine }) {
  const torch = useRef<SpotLight>(null);
  const flare = useRef<PointLight>(null);
  useEffect(() => {
    const l = torch.current;
    const parent = l?.parent;
    if (!l || !parent) return;
    parent.add(l.target);
    return () => void parent.remove(l.target);
  }, []);
  useFrame(({ clock }) => {
    const t = torch.current;
    const f = flare.current;
    if (!t || !f) return;
    const { x, y, z } = player.pos;
    const [dx, dz] = [-Math.sin(view.yaw), -Math.cos(view.yaw)];
    const h = player.crouched ? 0.9 : 1.35;
    t.position.set(x + dx * 0.35, y + h, z + dz * 0.35);
    t.target.position.set(x + dx * 8, y + h - Math.sin(view.pitch) * 6 - 0.4, z + dz * 8);
    t.intensity = engine.vision === 'light' ? 70 : 0;
    f.position.set(x + dx * 0.5, y + 2.2, z + dz * 0.5);
    // Lights cost time even when dark, so unused ones are taken out of the scene.
    t.visible = engine.vision === 'light';
    f.visible = engine.vision === 'flare';
    f.intensity = engine.vision === 'flare' ? 90 + Math.sin(clock.elapsedTime * 31) * 12 + Math.sin(clock.elapsedTime * 17) * 10 : 0;
  });
  return (
    <>
      <spotLight ref={torch} color="#fff1d6" angle={0.48} penumbra={0.65} distance={32} decay={1.7} intensity={0} />
      <pointLight ref={flare} color="#ff6a3c" distance={34} decay={1.5} intensity={0} />
    </>
  );
}
