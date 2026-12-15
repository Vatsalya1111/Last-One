import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DodecahedronGeometry, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, RingGeometry, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { DisasterEngine } from '../engine/DisasterEngine';
import { PX_PER_M } from '../engine/units';
import { sfx } from '../../services/audio';
import { puff } from './Dust';
import { player, shake } from './state';
import type { Vec3, World3DSpec } from './spec';

/** Seconds between the red marker and the impact: enough to run out of it, even on shaking ground. */
const WARNING = 1.4;
const POOL = 30;

interface Piece {
  landed: boolean;
  t: number;
  x: number;
  z: number;
  y: number;
  size: number;
  from: Vec3;
  turn: Vec3;
}

/** A lumpy stone, or a flat slab of ceiling. */
function lump(flat: boolean): BufferGeometry {
  const g = new DodecahedronGeometry(0.5, flat ? 0 : 1);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    // The same corner appears in several faces, so the change depends only on where it is.
    const k = 1 + 0.16 * Math.sin(x * 9 + y * 5) * Math.cos(z * 8 - y * 3);
    p.setXYZ(i, x * k * (flat ? 1.25 : 1.1), y * k * (flat ? 0.4 : 0.85), z * k);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Ceiling pieces (earthquake) or boulders from the slope above (landslide). Rates, areas and damage come
 * from the scenario, as in 2D: pieces aim near the player, and a red marker shows where each one lands.
 */
export function FallingDebris({ engine, spec }: { engine: DisasterEngine; spec: World3DSpec }) {
  const { hazard } = engine.cfg;
  const quake = hazard.kind === 'quake';
  const timer = useRef(0.4);
  const pieces = useRef<Piece[]>([]);
  const { body, ring } = useMemo(() => {
    const body = new InstancedMesh(lump(quake), new MeshStandardMaterial({ color: quake ? '#8c8a83' : '#57524a', roughness: 0.95, flatShading: true }), POOL);
    const disc = mergeGeometries([new RingGeometry(0.86, 1, 40), new RingGeometry(0.1, 0.16, 20)]).rotateX(-Math.PI / 2);
    const red = new MeshBasicMaterial({ color: '#ff3b2f', transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const ring = new InstancedMesh(disc, red, POOL);
    body.castShadow = body.receiveShadow = true;
    body.frustumCulled = ring.frustumCulled = false;
    body.count = ring.count = 0;
    return { body, ring };
  }, [quake]);
  useEffect(
    () => () => {
      for (const m of [body, ring]) {
        m.geometry.dispose();
        m.dispose();
      }
    },
    [body, ring],
  );
  const o = useMemo(() => new Object3D(), []);

  useFrame((_, delta) => {
    if (engine.paused || !hazard.debrisRate) return;
    const dt = Math.min(delta, 0.1);
    const list = pieces.current;
    const ground = (x: number, z: number) => spec.surface(x * PX_PER_M, z * PX_PER_M);
    timer.current -= dt;
    if ((quake ? engine.shaking : engine.hazardActive) && timer.current <= 0) {
      timer.current = 1 / hazard.debrisRate;
      const x = player.pos.x + (Math.random() - 0.5) * 15;
      const z = player.pos.z + (Math.random() - 0.5) * 13;
      const [px, py, a] = [x * PX_PER_M, z * PX_PER_M, hazard.debrisArea];
      if (quake ? spec.roof?.over(x, z) : !a || (px > a.x && px < a.x + a.w && py > a.y && py < a.y + a.h)) {
        const piece: Piece = {
          landed: false, t: 0, x, z, y: ground(x, z),
          size: quake ? 0.45 + Math.random() * 0.5 : 0.7 + Math.random() * 0.6,
          from: quake ? [0, (spec.roof?.height ?? 4) - 0.1, 0] : [(Math.random() - 0.5) * 6, 10, -14],
          turn: [Math.random() * 6, Math.random() * 6, Math.random() * 6],
        };
        if (list.length < POOL) list.push(piece);
        // Take the place of whatever has been lying there longest.
        else list[list.reduce((old, p, i) => (p.t > list[old].t ? i : old), 0)] = piece;
        if (quake) puff(x, piece.y + piece.from[1] - 0.2, z, 5, 0.4, 0.4);
      }
    }

    body.count = ring.count = list.length;
    list.forEach((p, i) => {
      p.t += dt;
      const drop = quake ? 0.62 : 1.15;
      const s = Math.min(1, Math.max(0, (p.t - (WARNING - drop)) / drop));
      if (!p.landed && p.t >= WARNING) {
        p.landed = true;
        const near = Math.max(0, 1 - Math.hypot(p.x - player.pos.x, p.z - player.pos.z) / 14);
        const hit = engine.debrisImpact(p.x * PX_PER_M, p.z * PX_PER_M);
        shake.kick = Math.max(shake.kick, hit ? 1 : near * 0.45);
        if (hit && !player.action?.lock) player.action = { clip: 'hit', left: 0.45, lock: false };
        if (near > 0) sfx('rubble');
        puff(p.x, p.y + 0.1, p.z, quake ? 12 : 14, quake ? 0.7 : 1);
      }
      if (quake) {
        // Breaks loose at the ceiling, then lies where it fell.
        o.position.set(p.x, p.y + 0.12 * p.size + p.from[1] * (1 - s * s), p.z);
        o.rotation.set(p.turn[0] * (0.06 + (1 - s) * 0.4), p.turn[1], p.turn[2] * 0.05 + (1 - s) * 0.8);
        o.scale.setScalar(s > 0 ? p.size : 0);
      } else {
        // Flies in from the slope above, bounces on and comes to rest further down.
        const after = p.t - WARNING;
        const go = p.landed ? 1 - Math.exp(-after * 1.5) : 0;
        const z = p.landed ? p.z + go * 4.2 : p.z + p.from[2] * (1 - s);
        const x = p.x + p.from[0] * (1 - s);
        const up = p.landed ? Math.abs(Math.sin(after * 5.2)) * Math.exp(-after * 2.1) * 1.1 : p.from[1] * (1 - s * s);
        o.position.set(x, (p.landed ? ground(x, z) : p.y) + p.size * 0.32 + up, z);
        o.rotation.set(p.turn[0] + (p.landed ? 8 + go * 6 : s * 8), p.turn[1], p.turn[2]);
        // Gone after a quarter of a minute.
        o.scale.setScalar(s > 0 ? p.size * Math.min(1, Math.max(0, 14 - p.t)) : 0);
      }
      o.updateMatrix();
      body.setMatrixAt(i, o.matrix);

      // Marker: lies on the slope and closes in on the danger radius.
      o.position.set(p.x, p.y + 0.06, p.z);
      o.rotation.set(quake ? 0 : Math.atan2(ground(p.x, p.z - 1) - ground(p.x, p.z + 1), 2), 0, quake ? 0 : Math.atan2(ground(p.x + 1, p.z) - ground(p.x - 1, p.z), 2));
      o.scale.setScalar(p.landed ? 0 : 1.55 + 0.9 * (1 - p.t / WARNING));
      o.updateMatrix();
      ring.setMatrixAt(i, o.matrix);
    });
    body.instanceMatrix.needsUpdate = ring.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <primitive object={body} />
      <primitive object={ring} />
    </>
  );
}
