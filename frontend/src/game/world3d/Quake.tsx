import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { BufferGeometry, Color, Float32BufferAttribute, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, type Group, type PointLight } from 'three';
import type { DisasterEngine } from '../engine/DisasterEngine';
import { toast } from '../../store/uiStore';
import { sfx } from '../../services/audio';
import { useGame } from '../../store/gameStore';
import { useSettings } from '../../store/settingsStore';
import { pNow } from '../../locales/i18n';
import { WINDOWS } from '../disasters/earthquake/world3d';
import { puff } from './Dust';
import { Buildings, Model } from './Environment';
import type { Quality } from './quality';
import { player, shake } from './state';
import type { Vec3, World3DSpec } from './spec';

/** Ground shaking: how hard the camera trembles, and the rumble, for as long as the engine says so. */
export function Shaking({ engine }: { engine: DisasterEngine }) {
  const rumble = useRef(0);
  const calm = useMemo(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, []);
  useEffect(() => () => void Object.assign(shake, { level: 0, kick: 0 }), []);
  useFrame((_, dt) => {
    const on = engine.shaking && !engine.paused;
    shake.scale = (useSettings.getState().graphics === 'low' ? 0.5 : 1) * (calm ? 0.25 : 1);
    shake.level += ((on ? engine.shakeIntensity / 0.008 : 0) - shake.level) * (1 - Math.exp(-(on ? 5 : 3) * dt));
    shake.kick *= Math.exp(-7 * dt);
    rumble.current -= dt;
    if (on && rumble.current <= 0) {
      rumble.current = 1.15;
      sfx('quake');
    }
  });
  return null;
}

/** True once any of the flags is set. */
const useFlag = (...any: string[]) => useGame((s) => any.some((f) => s.progress.flags.includes(f)));

// ---------------------------------------------------------------- lights
const COOL = new Color('#cfe3e6');

const SODIUM = new Color('#ffb765');
const ROOM = new Color('#dcebea');

/** Strip lights that swing and flicker in the quake. They share a few real lights with the street lamps: the ones nearest the player get them. */
export function CeilingLights({ at, lamps, quality, worn }: { at: Vec3[]; lamps: Vec3[]; quality: Quality; /** A third are dead from the start. */ worn?: boolean }) {
  const over = useFlag('quake_over') || worn;
  const root = useRef<Group>(null);
  const pool = useRef<(PointLight | null)[]>([]);
  const n = Math.max(2, quality.lampLights);
  const tubes = useMemo(() => at.map(() => new MeshBasicMaterial({ color: COOL, toneMapped: false })), [at]);
  const metal = useMemo(() => new MeshStandardMaterial({ color: '#4c5152', roughness: 0.7 }), []);
  const swing = useRef(0);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    swing.current += (Math.min(1, shake.level) - swing.current) * (1 - Math.exp(-(shake.level > swing.current ? 3 : 0.5) * dt));
    const power = at.map((_, i) => {
      // A few are already dead when the player arrives; the quake takes a third of the rest.
      if (i % 7 === 4 || (over && i % 3 === 0)) return 0;
      const shaken = shake.level > 0.15 && Math.sin(t * (17 + i) + i * 9) + Math.sin(t * 7.3 + i * 4) < -0.6;
      const faulty = i % 5 === 2 && Math.sin(t * 2.1 + i) + Math.sin(t * 13.7) > 1.5;
      return (shaken || faulty ? 0.25 : 1) * (over ? 0.55 : 1);
    });
    root.current?.children.forEach((g, i) => {
      g.rotation.z = Math.sin(t * (4.1 + (i % 3) * 0.4) + i * 2) * 0.34 * swing.current + (over && i % 3 === 0 ? 0.42 : 0);
      g.rotation.x = Math.sin(t * 3.4 + i) * 0.12 * swing.current;
      tubes[i].color.copy(COOL).multiplyScalar(0.05 + power[i] * 0.95);
    });
    // A lamp's light fades to nothing just before another one takes its place, so nothing pops.
    const order = [...at, ...lamps].map((p, i) => ({ i, d: i >= at.length || power[i] ? Math.hypot(p[0] - player.pos.x, p[2] - player.pos.z) : 1e3 + i })).sort((a, b) => a.d - b.d);
    pool.current.forEach((l, k) => {
      if (!l) return;
      const { i, d } = order[k];
      const lamp = lamps[i - at.length];
      const [x, y, z] = lamp ?? at[i];
      l.position.set(x, y - 0.2, z);
      l.color.copy(lamp ? SODIUM : ROOM);
      l.intensity = (lamp ? 18 : 26 * power[i]) * Math.min(1, Math.max(0, (order[n].d - d) / 3));
    });
  });
  return (
    <>
      <group ref={root}>
        {at.map((p, i) => (
          <group key={i} position={[p[0], p[1] + 0.4, p[2]]}>
            <mesh material={metal} position={[0, -0.38, 0]}>
              <boxGeometry args={[0.26, 0.07, 1.5]} />
            </mesh>
            {[-0.6, 0.6].map((z) => (
              <mesh key={z} material={metal} position={[0, -0.18, z]}>
                <boxGeometry args={[0.015, 0.36, 0.015]} />
              </mesh>
            ))}
            <mesh material={tubes[i]} position={[0, -0.425, 0]}>
              <boxGeometry args={[0.17, 0.03, 1.4]} />
            </mesh>
          </group>
        ))}
      </group>
      {Array.from({ length: n }, (_, k) => (
        <pointLight key={k} ref={(l) => void (pool.current[k] = l)} distance={15} decay={1.5} intensity={0} />
      ))}
    </>
  );
}

// --------------------------------------------------------------- windows
const SHARDS = 220;

/** The lab windows: whole until the quake, then glass all over the floor beneath them. */
export function LabWindows() {
  const broken = useFlag('quake_on', 'quake_over');
  // Already broken when this mounts, for example after a graphics change: no second crash.
  const s = useRef({ heard: broken, t: broken ? 9 : 0, settled: false });
  const { pane, shards, glass } = useMemo(() => {
    const glass = new MeshStandardMaterial({ color: '#9fb4b6', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.26, depthWrite: false });
    const bit = new BufferGeometry().setAttribute('position', new Float32BufferAttribute([-0.5, 0, -0.3, 0.45, 0, -0.1, -0.1, 0, 0.5], 3));
    bit.setAttribute('normal', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    const shards = new InstancedMesh(bit, new MeshStandardMaterial({ color: '#b9cdd0', roughness: 0.05, metalness: 0.4, side: 2 }), SHARDS);
    shards.frustumCulled = false;
    const width = (WINDOWS.x1 - WINDOWS.x0) / WINDOWS.panes;
    return { pane: Array.from({ length: WINDOWS.panes }, (_, i) => WINDOWS.x0 + (i + 0.5) * width), shards, glass };
  }, []);
  useEffect(
    () => () => {
      shards.geometry.dispose();
      glass.dispose();
      shards.dispose();
    },
    [glass, shards],
  );
  const o = useMemo(() => new Object3D(), []);
  useFrame((_, dt) => {
    const c = s.current;
    shards.visible = broken;
    if (!broken || c.settled) return;
    if (!c.heard) {
      c.heard = true;
      sfx('glass');
      setTimeout(() => sfx('glass'), 260);
    }
    c.t += Math.min(dt, 0.1);
    c.settled = c.t > 2.5;
    for (let i = 0; i < SHARDS; i++) {
      const r = (k: number) => Math.abs((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1);
      const y0 = WINDOWS.y0 + r(1) * (WINDOWS.y1 - WINDOWS.y0);
      const age = Math.max(0, c.t - r(2) * 0.5);
      const k = Math.min(1, age / Math.sqrt((2 * y0) / 9.81));
      o.position.set(WINDOWS.x0 + r(3) * (WINDOWS.x1 - WINDOWS.x0) + (r(4) - 0.5) * k, Math.max(0.012 + r(5) * 0.01, y0 * (1 - k * k)), WINDOWS.z + 0.5 + r(6) ** 1.6 * 3 * k);
      o.rotation.set(k < 1 ? age * 9 * r(7) : (r(7) - 0.5) * 0.16, r(8) * 6.28, k < 1 ? age * 7 : 0);
      o.scale.setScalar(0.08 + r(9) ** 2 * 0.28);
      o.updateMatrix();
      shards.setMatrixAt(i, o.matrix);
    }
    shards.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <primitive object={shards} />
      {!broken &&
        pane.map((x) => (
          <mesh key={x} material={glass} position={[x, (WINDOWS.y0 + WINDOWS.y1) / 2, WINDOWS.z]}>
            <boxGeometry args={[(WINDOWS.x1 - WINDOWS.x0) / WINDOWS.panes - 0.1, WINDOWS.y1 - WINDOWS.y0, 0.02]} />
          </mesh>
        ))}
    </>
  );
}

// --------------------------------------------------------------- shelves
const ROW = [23.4, 25.9, 28.4];
const core = new MeshStandardMaterial({ color: '#7d7265', roughness: 0.9 });

/** Unsecured shelves along the lab's south wall. They tip over into the room in the first seconds. */
export function SampleShelves() {
  const down = useFlag('quake_on', 'quake_over');
  const root = useRef<Group>(null);
  const s = useRef({ t: 0, tilt: ROW.map((): number => (down ? 1 : 0)), speed: ROW.map(() => 0) });
  useFrame((_, delta) => {
    const c = s.current;
    const dt = Math.min(delta, 0.05);
    c.t += dt;
    if (!down) c.t = 0;
    root.current?.children.forEach((g, i) => {
      if (down && c.tilt[i] < 1 && c.t > 0.8 + i * 0.7) {
        // Like a tree: slowly at first, then all at once.
        c.speed[i] += (0.5 + c.tilt[i] * 9) * dt;
        c.tilt[i] = Math.min(1, c.tilt[i] + c.speed[i] * dt);
        if (c.tilt[i] === 1) {
          sfx('rubble');
          shake.kick = Math.max(shake.kick, 0.6);
          puff(ROW[i], 0.2, 40.6, 14, 0.9);
        }
      }
      g.rotation.x = -c.tilt[i] * 1.46 + Math.sin(c.t * 21 + i) * 0.02 * Math.min(1, shake.level) * (1 - c.tilt[i]);
    });
  });
  return (
    <>
      <group ref={root}>
        {ROW.map((x) => (
          <group key={x} position={[x - 0.13, 0, 41.8]}>
            <group position={[0, 0, 0.37]}>
              <Model name="steel_frame_shelves_03" />
              {[0.35, 0.95, 1.55].flatMap((y) =>
                [-0.6, 0.15, 0.85].map((bx, k) => (
                  <mesh key={`${y}${bx}`} material={core} position={[bx, y + 0.12, 0]} rotation={[0, (k + y) * 0.2, 0]} castShadow>
                    <boxGeometry args={[0.5, 0.2, 0.42]} />
                  </mesh>
                )),
              )}
            </group>
          </group>
        ))}
      </group>
      <RigidBody key={String(down)} type="fixed" colliders={false}>
        {down ? <CuboidCollider args={[3.7, 0.36, 1.12]} position={[25.9, 0.36, 40.65]} /> : <CuboidCollider args={[3.7, 1.15, 0.37]} position={[25.9, 1.15, 42.17]} />}
      </RigidBody>
      {down &&
        [[22.6, 39.1], [24.7, 38.6], [26.9, 38.9], [28.8, 38.4], [29.8, 39.8], [25.6, 38]].map(([x, z], i) => (
          <mesh key={x} material={core} position={[x, 0.06, z]} rotation={[Math.PI / 2, 0, i * 1.3]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.5 + (i % 3) * 0.25, 10]} />
          </mesh>
        ))}
    </>
  );
}

// -------------------------------------------------------------- fissures
/** Cracks that open in the courtyard once the quake is over. Falling in hurts, and the survivor climbs back out. */
export function Fissures({ engine, pits, quality }: { engine: DisasterEngine; pits: NonNullable<World3DSpec['pits']>; quality: Quality }) {
  const open = useFlag('quake_over');
  const lids = useMemo(() => pits.map((p) => p.box), [pits]);
  // Broken slabs of asphalt tipping into the crack along both edges.
  const rims = useMemo(
    () =>
      pits.flatMap(({ box: { size: [w, , d], at: [x, , z] } }) =>
        Array.from({ length: Math.round(d / 0.8) * 2 }, (_, i) => {
          const side = i % 2 ? 1 : -1;
          const r = (k: number) => Math.abs((Math.sin(i * 7.13 + x + z + k * 41.7) * 9871.3) % 1);
          return {
            m: 'asphalt' as const,
            size: [0.5 + r(1) * 0.7, 0.14, 0.6 + r(2) * 0.6] as Vec3,
            at: [x + side * (w / 2 - 0.02 + (r(3) - 0.5) * 0.4), 0.02 - r(4) * 0.12, z - d / 2 + 0.4 + (i >> 1) * 0.8] as Vec3,
            rot: [(r(5) - 0.5) * 0.3, r(6) * 1.2 - 0.6, -side * (0.12 + r(7) * 0.5)] as Vec3,
            ghost: true,
          };
        }),
      ),
    [pits],
  );
  useFrame(() => {
    if (!open || engine.paused || player.warp || player.pos.y > -1.5) return;
    const { x, z } = player.pos;
    const near = [...pits].sort((a, b) => Math.hypot(a.box.at[0] - x, a.box.at[2] - z) - Math.hypot(b.box.at[0] - x, b.box.at[2] - z))[0];
    const half = near.box.size[2] / 2;
    player.warp = near.out(Math.min(near.box.at[2] + half, Math.max(near.box.at[2] - half, z)));
    player.action = { clip: 'kneel', left: 0.9, lock: true };
    engine.strike('fall', 8);
    sfx('damage');
    toast(pNow({ en: 'You fell into the fissure and climbed out. Go around it.', hi: 'आप दरार में गिरे और बाहर निकले। इसके किनारे से जाएँ।' }), 'bad');
  });
  return <Buildings key={String(open)} boxes={open ? rims : lids} skyline={[]} quality={quality} />;
}
