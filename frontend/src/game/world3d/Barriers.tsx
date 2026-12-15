import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { BoxGeometry, DodecahedronGeometry, MeshStandardMaterial, type Group } from 'three';
import type { DisasterEngine } from '../engine/DisasterEngine';
import { sfx } from '../../services/audio';
import { puff } from './Dust';
import { useWorldChanges } from './MissionObjects';
import type { Barrier } from './spec';

const steel = new MeshStandardMaterial({ color: '#5b5f5d', roughness: 0.6, metalness: 0.4 });
const stone = new MeshStandardMaterial({ color: '#5f5b53', roughness: 0.95, flatShading: true });
const slab = new MeshStandardMaterial({ color: '#85837c', roughness: 0.92 });
const CUBE = new BoxGeometry(1, 1, 1);
const ROCK = new DodecahedronGeometry(0.58, 0);

/** A heap that fills its box. Once the way is cleared the pieces roll aside and settle into the ground. */
function Heap({ closed, barrier: { box } }: { closed: boolean; barrier: Barrier }) {
  const root = useRef<Group>(null);
  const open = useRef(closed ? 0 : 1);
  const [w, h, d] = box.size;
  const rocky = box.m === 'rock';
  const pieces = useMemo(
    () =>
      Array.from({ length: Math.round(w * d * (rocky ? 2 : 5)) + 14 }, (_, i) => {
        const r = (k: number) => Math.abs((Math.sin(i * 17.31 + k * 51.7) * 23421.63) % 1);
        const up = r(1);
        // Wide at the bottom, narrow at the top.
        const k = 1 - up * 0.45;
        const s = (rocky ? 0.75 : 0.5) + r(2) * (rocky ? 0.75 : 0.6);
        return {
          at: [(r(3) - 0.5) * w * k, -h / 2 + s * 0.3 + up * (h - s * 0.5), (r(4) - 0.5) * d * k] as const,
          scale: (rocky ? [s * 1.2, s, s * 1.1] : [s * 1.7, s * 0.42, s * 1.3]) as [number, number, number],
          turn: [r(5) * (rocky ? 6 : 1.4) - 0.7, r(6) * 6, r(7) * (rocky ? 6 : 1.4) - 0.7] as const,
          side: r(8) > 0.5 ? 1 : -1,
        };
      }),
    [w, h, d, rocky],
  );
  useEffect(() => {
    if (closed || open.current > 0) return;
    sfx('rubble');
    for (const z of [-0.3, 0, 0.3]) puff(box.at[0], box.at[1] - h / 3, box.at[2] + z * d, 12, 1);
  }, [closed, box, h, d]);
  useFrame((_, dt) => {
    open.current = closed ? 0 : Math.min(1, open.current + dt / 1.4);
    const k = open.current;
    if (root.current) root.current.visible = k < 1;
    root.current?.children.forEach((m, i) => {
      const p = pieces[i];
      const along = d > w;
      m.position.set(p.at[0] + (along ? 0 : p.side * k * 2), p.at[1] - k * k * (h + 0.4), p.at[2] + (along ? p.side * k * 2 : 0));
      m.rotation.set(p.turn[0] + k * 3, p.turn[1], p.turn[2] + k * 2);
    });
  });
  return (
    <group ref={root}>
      {pieces.map((p, i) => (
        <mesh key={i} geometry={rocky ? ROCK : CUBE} material={rocky ? stone : slab} scale={p.scale} castShadow receiveShadow />
      ))}
    </group>
  );
}

/** Two leaves that swing open: bars for a gate, sheet metal for a hatch. */
function Leaves({ closed, barrier }: { closed: boolean; barrier: Barrier }) {
  const pivots = useRef<Group>(null);
  const [w, h] = barrier.box.size;
  useFrame((_, dt) => {
    pivots.current?.children.forEach((g, i) => {
      const to = closed ? 0 : (i ? 1 : -1) * 1.75;
      g.rotation.y += (to - g.rotation.y) * (1 - Math.exp(-3 * dt));
    });
  });
  const bars = Math.max(2, Math.round(w / 2 / 0.28));
  return (
    <group ref={pivots}>
      {[-1, 1].map((side) => (
        <group key={side} position={[(side * w) / 2, 0, 0]}>
          {barrier.kind === 'hatch' ? (
            <mesh material={steel} position={[(-side * w) / 4, 0, 0]} castShadow>
              <boxGeometry args={[w / 2 - 0.04, h, 0.08]} />
            </mesh>
          ) : (
            <>
              {[-h / 2 + 0.2, 0.1, h / 2 - 0.1].map((y) => (
                <mesh key={y} material={steel} position={[(-side * w) / 4, y, 0]} castShadow>
                  <boxGeometry args={[w / 2 - 0.05, 0.07, 0.07]} />
                </mesh>
              ))}
              {Array.from({ length: bars }, (_, k) => (
                <mesh key={k} material={steel} position={[-side * (0.08 + (k * (w / 2 - 0.12)) / (bars - 1)), 0, 0]} castShadow>
                  <boxGeometry args={[0.04, h, 0.04]} />
                </mesh>
              ))}
            </>
          )}
        </group>
      ))}
    </group>
  );
}

const heavy = new MeshStandardMaterial({ color: '#4a5154', roughness: 0.5, metalness: 0.6 });
const stripe = new MeshStandardMaterial({ color: '#a8842f', roughness: 0.7 });

/** A blast door across a corridor that runs along X: two thick leaves that grind into the walls. */
function Blast({ closed, barrier }: { closed: boolean; barrier: Barrier }) {
  const leaves = useRef<Group>(null);
  const open = useRef(closed ? 0 : 1);
  const [w, h, d] = barrier.box.size;
  useEffect(() => {
    if (!closed && open.current === 0) sfx('blastdoor');
  }, [closed]);
  useFrame((_, dt) => {
    const to = closed ? 0 : 1;
    open.current += Math.sign(to - open.current) * Math.min(Math.abs(to - open.current), dt / 2.6);
    const k = open.current ** 2 * (3 - 2 * open.current);
    leaves.current?.children.forEach((g, i) => (g.position.z = (i ? 1 : -1) * (d / 4 + k * (d / 2 - 0.12))));
  });
  return (
    <group ref={leaves}>
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, (side * d) / 4]}>
          <mesh material={heavy} castShadow receiveShadow>
            <boxGeometry args={[w, h, d / 2 - 0.02]} />
          </mesh>
          {[-0.32, 0.02, 0.34].map((y) => (
            <mesh key={y} material={steel} position={[0, y * h, 0]}>
              <boxGeometry args={[w + 0.1, 0.16, d / 2 - 0.1]} />
            </mesh>
          ))}
          <mesh material={stripe} position={[0, -h / 2 + 0.3, (-side * d) / 4 + side * 0.2]}>
            <boxGeometry args={[w + 0.04, 0.5, 0.3]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Something that blocks the way while its condition holds. */
export function BarrierView({ engine, barrier }: { engine: DisasterEngine; barrier: Barrier }) {
  useWorldChanges(engine);
  const closed = engine.check(barrier.while);
  const [w, h, d] = barrier.box.size;
  return (
    <group position={barrier.box.at}>
      {barrier.kind === 'rubble' ? <Heap closed={closed} barrier={barrier} /> : barrier.kind === 'blast' ? <Blast closed={closed} barrier={barrier} /> : <Leaves closed={closed} barrier={barrier} />}
      {closed && (
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[w / 2, h / 2, Math.max(0.15, d / 2)]} />
        </RigidBody>
      )}
    </group>
  );
}
