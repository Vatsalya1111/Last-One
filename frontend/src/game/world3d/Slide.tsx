import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { BufferAttribute, BufferGeometry, CylinderGeometry, DodecahedronGeometry, InstancedMesh, MeshStandardMaterial, Object3D, type Group } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { DisasterEngine } from '../engine/DisasterEngine';
import { setRiver, sfx } from '../../services/audio';
import { useGame } from '../../store/gameStore';
import cfg from '../disasters/landslide/config';
import { BRIDGE_Z, RIVER, WEIR, mudFront, mudTop, riverLevel, terrain } from '../disasters/landslide/world3d';
import { PX_PER_M } from '../engine/units';
import { asset } from './assets';
import { puff } from './Dust';
import { rippleTexture } from './FloodWater';
import { terrainIndex } from './terrain';
import { player } from './state';

const area = cfg.hazard.area!;
const LEFT = area.x / PX_PER_M;
const WIDTH = area.w / PX_PER_M;
/** Grid of the mud surface. It starts above the map, where the slope broke away. */
const GRID = { nx: 33, nz: 112, z0: -16, dz: 0.64 };
const BOULDERS = 34;
const LOGS = 12;

/** The mud flow: a moving surface over the gully with boulders and trees in it. Its shape is the same function the rules use. */
export function Mud({ engine }: { engine: DisasterEngine }) {
  const [map, normalMap] = useTexture([asset('textures/brown_mud_leaves_01_diffuse.webp'), asset('textures/brown_mud_leaves_01_nor_gl.webp')]);
  const c = useRef({ flow: 0, drawn: -1, front: 0, spray: 0 });
  const { geometry, material, uniforms, rocks, logs } = useMemo(() => {
    const g = new BufferGeometry();
    const { nx, nz, z0, dz } = GRID;
    g.setAttribute('position', new BufferAttribute(new Float32Array(nx * nz * 3), 3));
    const uv = new Float32Array(nx * nz * 2);
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) uv.set([((i / (nx - 1)) * WIDTH) / 3.5, -(z0 + j * dz) / 3.5], k * 2);
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setIndex(new BufferAttribute(terrainIndex({ nx, nz }), 1));
    const uniforms = { uFlow: { value: 0 } };
    const material = new MeshStandardMaterial({ map, normalMap, color: '#6e4a27', roughness: 0.68 });
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uFlow;')
        .replace(
          '#include <map_fragment>',
          `// Stretched along the flow, with the middle moving faster than the edges.
          vec2 run = vec2(vMapUv.x * 1.3, vMapUv.y * 0.45 + uFlow * 0.29);
          float thick = texture2D(map, run, 2.5).g;
          float fine = texture2D(map, run * 2.7).g;
          float streak = texture2D(map, vec2(vMapUv.x * 2.2, vMapUv.y * 0.12 + uFlow * 0.07), 2.0).g;
          // Dark furrows and pale ridges, so it reads as churned earth rather than water.
          diffuseColor.rgb *= max(0.12, thick * 1.9 + fine * 1.1 + streak * 1.3 - 0.55);`,
        );
    };
    const rock = new DodecahedronGeometry(0.5, 1);
    const p = rock.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const k = 1 + 0.18 * Math.sin(p.getX(i) * 8 + p.getY(i) * 6) * Math.cos(p.getZ(i) * 7);
      p.setXYZ(i, p.getX(i) * k * 1.15, p.getY(i) * k * 0.85, p.getZ(i) * k);
    }
    rock.computeVertexNormals();
    const rocks = new InstancedMesh(rock, new MeshStandardMaterial({ color: '#4c443a', roughness: 0.9, flatShading: true }), BOULDERS);
    const log = mergeGeometries([
      new CylinderGeometry(0.11, 0.19, 5, 8),
      ...[-1.2, -0.3, 0.5, 1.3, 1.9].map((y, i) => new CylinderGeometry(0.015, 0.05, 1.1, 5).translate(0, 0.5, 0).rotateZ(1.1).rotateY(i * 2.3).translate(0, y, 0)),
    ]).rotateX(Math.PI / 2);
    const logs = new InstancedMesh(log, new MeshStandardMaterial({ color: '#3a2c20', roughness: 0.95 }), LOGS);
    for (const m of [rocks, logs]) {
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
    }
    return { geometry: g, material, uniforms, rocks, logs };
  }, [map, normalMap]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
      for (const m of [rocks, logs]) {
        m.geometry.dispose();
        m.dispose();
      }
    },
    [geometry, material, rocks, logs],
  );
  const o = useMemo(() => new Object3D(), []);

  useFrame((_, delta) => {
    const s = c.current;
    const h = engine.hazard;
    rocks.visible = logs.visible = h > 0;
    if (engine.paused && s.drawn === h) return;
    const dt = Math.min(delta, 0.1);
    const moving = engine.hazardActive && !engine.paused;
    if (moving) s.flow += dt * 3.2;
    if (!moving && s.drawn === h) return;
    s.drawn = h;
    uniforms.uFlow.value = s.flow;

    const { nx, nz, z0, dz } = GRID;
    const pos = geometry.getAttribute('position') as BufferAttribute;
    for (let j = 0, k = 0; j < nz; j++) {
      const z = z0 + j * dz;
      for (let i = 0; i < nx; i++, k++) {
        const x = LEFT + 0.02 + (i / (nx - 1)) * (WIDTH - 0.04);
        // Lumps that travel with the flow: looks only, a few centimetres.
        const lump =
          0.16 * Math.sin(x * 1.7 + Math.sin(z * 0.5)) * Math.sin((z - s.flow) * 1.3 + x * 0.4) +
          0.08 * Math.sin((z - s.flow) * 2.9 + x * 2.3) +
          0.06 * Math.sin(x * 4.1 - (z - s.flow) * 3.7);
        pos.setXYZ(k, x, mudTop(h, x, z) + lump, z);
      }
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();

    const front = mudFront(h);
    const carried = (mesh: InstancedMesh, n: number, reach: number, sink: number, each: (i: number, r: (k: number) => number) => void) => {
      for (let i = 0; i < n; i++) {
        const r = (k: number) => Math.abs((Math.sin(i * 12.9898 + k * 78.233 + n) * 43758.5453) % 1);
        // Pieces start up the slope and drift towards the front, where they pile up.
        const behind = 0.7 + r(1) ** 1.5 * reach;
        const x = LEFT + WIDTH * (0.24 + r(2) * 0.52) + Math.sin(s.flow * 0.2 + i) * 0.25;
        const z = front - behind;
        o.position.set(x, mudTop(h, x, z) + sink * r(3), z);
        each(i, r);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    carried(rocks, BOULDERS, 30, 0.16, (i, r) => {
      o.rotation.set(s.flow * (0.25 + r(4) * 0.5), i * 2.1, s.flow * 0.08 * r(5));
      o.scale.setScalar(0.45 + r(6) ** 2 * 1.5);
    });
    carried(logs, LOGS, 22, 0.2, (_i, r) => {
      o.rotation.set((r(4) - 0.5) * 0.35, r(5) * 3.1 + Math.sin(s.flow * 0.11 + r(6) * 6) * 0.3, s.flow * 0.1 * r(7));
      o.scale.setScalar(0.7 + r(8) * 0.5);
    });

    // Spray and grit thrown up at the front.
    s.spray -= dt;
    if (moving && s.spray <= 0 && Math.abs(front - player.pos.z) < 40) {
      s.spray = 0.16;
      const x = LEFT + WIDTH * (0.22 + Math.random() * 0.56);
      puff(x, mudTop(h, x, front - 1.2), front - 0.6, 3, 0.9, 1);
    }
  });
  return (
    <>
      <mesh geometry={geometry} material={material} receiveShadow />
      <primitive object={rocks} />
      <primitive object={logs} />
    </>
  );
}

/** The swollen river, following the fall of the valley, with white water below the weir. */
export function River({ engine }: { engine: DisasterEngine }) {
  const { geometry, material, uniforms } = useMemo(() => {
    const [nx, z0, z1, dz] = [7, -50, 100, 1];
    const nz = (z1 - z0) / dz + 1;
    const pos = new Float32Array(nx * nz * 3);
    for (let j = 0, k = 0; j < nz; j++)
      for (let i = 0; i < nx; i++, k++) {
        const z = z0 + j * dz;
        pos.set([RIVER.x0 - 0.9 + (i / (nx - 1)) * (RIVER.x1 - RIVER.x0 + 1.8), riverLevel(z) - (z > WEIR.z0 + 1 ? 0.5 : 0), z], k * 3);
      }
    const g = new BufferGeometry().setAttribute('position', new BufferAttribute(pos, 3));
    g.setIndex(new BufferAttribute(terrainIndex({ nx, nz }), 1));
    g.computeVertexNormals();
    const uniforms = { uTime: { value: 0 }, uRipple: { value: rippleTexture() } };
    const material = new MeshStandardMaterial({ color: '#4d4637', roughness: 0.25, transparent: true, opacity: 0.95 });
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uTime; uniform sampler2D uRipple;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec2 a = texture2D(uRipple, vec2(vAt.x * 0.16, vAt.z * 0.06 - uTime * 0.2)).xy + texture2D(uRipple, vec2(vAt.x * 0.31 + 0.3, vAt.z * 0.13 - uTime * 0.33)).xy - 1.0;
          float bank = smoothstep(1.7, 2.9, abs(vAt.x - ${((RIVER.x0 + RIVER.x1) / 2).toFixed(2)}));
          float below = smoothstep(${(WEIR.z1 - 0.5).toFixed(1)}, ${(WEIR.z1 + 0.3).toFixed(1)}, vAt.z) * smoothstep(${(WEIR.z1 + 9).toFixed(1)}, ${WEIR.z1.toFixed(1)}, vAt.z);
          float foam = smoothstep(0.16, 0.62, a.x + a.y * 0.7 + bank * 0.28 + below * 0.75);
          diffuseColor.rgb = mix(diffuseColor.rgb * (0.8 + a.y * 0.5), vec3(0.46, 0.45, 0.4), foam * 0.75);`,
        )
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(a.x * 0.7, 1.0, a.y * 0.7)), 0.0)).xyz);')
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular *= 0.45;');
    };
    return { geometry: g, material, uniforms };
  }, []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
      uniforms.uRipple.value.dispose();
    },
    [geometry, material, uniforms],
  );
  useFrame((_, dt) => {
    if (!engine.paused) uniforms.uTime.value += Math.min(dt, 0.1);
  });
  return <mesh geometry={geometry} material={material} receiveShadow />;
}

const wood = new MeshStandardMaterial({ color: '#5a4a37', roughness: 0.9 });
const rope = new MeshStandardMaterial({ color: '#8b7f63', roughness: 1 });
const SPAN = { x0: RIVER.x0 - 0.6, x1: RIVER.x1 + 0.6 };
const PLANKS = 17;
const MISSING = [5, 8, 9, 13];
const top = (x: number) => terrain.at(x, BRIDGE_Z) + 0.12;
/** Height of the sagging deck, 0 to 1 along the bridge. */
const deck = (k: number) => top(SPAN.x0) + (top(SPAN.x1) - top(SPAN.x0)) * k - Math.sin(k * Math.PI) * 0.55;

/** The damaged suspension bridge. It sways, and comes apart once it has been crossed. */
export function RopeBridge({ engine }: { engine: DisasterEngine }) {
  const gone = useGame((s) => s.progress.flags.includes('bridge_done'));
  const root = useRef<Group>(null);
  const drop = useRef(gone ? 9 : 0);
  useEffect(() => {
    if (gone && drop.current === 0) sfx('rubble');
  }, [gone]);
  useFrame(({ clock }, dt) => {
    drop.current = gone ? Math.min(9, drop.current + (engine.paused ? 0 : dt)) : 0;
    const t = clock.elapsedTime;
    root.current?.children.forEach((g, i) => {
      const k = g.userData.k as number;
      const sway = Math.sin(k * Math.PI);
      const fall = Math.max(0, drop.current - Math.abs(k - 0.5) * 0.5);
      g.position.y = deck(k) + (g.userData.up as number) + Math.sin(t * 1.5 + k * 3) * 0.035 * sway - fall * fall * 5;
      g.position.z = BRIDGE_Z + (g.userData.z as number) + Math.sin(t * 0.9) * 0.07 * sway;
      g.rotation.x = Math.sin(t * 1.1 + i) * 0.05 * sway + fall * (i % 2 ? 2 : -1.6);
      g.visible = drop.current < 2.5;
    });
  });
  const cell = (SPAN.x1 - SPAN.x0) / PLANKS;
  const parts = Array.from({ length: PLANKS }, (_, i) => ({ i, k: (i + 0.5) / PLANKS }));
  const slopeAt = (k: number) => Math.atan2(deck(k + 0.03) - deck(k - 0.03), 0.06 * (SPAN.x1 - SPAN.x0));
  return (
    <>
      <group ref={root}>
        {parts.flatMap(({ i, k }) => [
          ...(MISSING.includes(i)
            ? []
            : [
                <mesh key={i} material={wood} userData={{ k, z: i === 7 ? 0.2 : 0, up: i === 7 ? -0.1 : 0 }} position={[SPAN.x0 + (i + 0.5) * cell, 0, 0]} rotation={[0, i === 7 ? 0.3 : 0, slopeAt(k)]} castShadow>
                  <boxGeometry args={[cell * 0.78, 0.05, 1.3 - (i % 3) * 0.12]} />
                </mesh>,
              ]),
          ...[-0.62, 0.62].flatMap((z) =>
            [0.02, 0.95].map((up) => (
              <mesh key={`${i}${z}${up}`} material={rope} userData={{ k, z, up }} position={[SPAN.x0 + (i + 0.5) * cell, 0, 0]} rotation={[0, 0, slopeAt(k)]}>
                <boxGeometry args={[cell * 1.06, 0.035, 0.035]} />
              </mesh>
            )),
          ),
          ...(i % 2 ? [-0.62, 0.62].map((z) => (
            <mesh key={`${i}${z}h`} material={rope} userData={{ k, z, up: 0.48 }} position={[SPAN.x0 + (i + 0.5) * cell, 0, 0]}>
              <boxGeometry args={[0.02, 0.95, 0.02]} />
            </mesh>
          )) : []),
        ])}
      </group>
      {[SPAN.x0, SPAN.x1].flatMap((x) =>
        [-0.66, 0.66].map((z) => (
          <mesh key={`${x}${z}`} material={wood} position={[x, top(x) + 0.35, BRIDGE_Z + z]} castShadow>
            <cylinderGeometry args={[0.1, 0.13, 2.1, 8]} />
          </mesh>
        )),
      )}
    </>
  );
}

/** One roar for the river and the slide: whichever is louder where the player stands. */
export function SlideSound({ engine }: { engine: DisasterEngine }) {
  const timer = useRef(0);
  useEffect(() => () => setRiver(null), []);
  useFrame((_, dt) => {
    timer.current += dt;
    if (timer.current < 0.25) return;
    timer.current = 0;
    const { x, z } = player.pos;
    const bank = Math.max(RIVER.x0 - x, x - RIVER.x1, 0);
    const side = Math.max(LEFT - x, x - LEFT - WIDTH, 0);
    const mud = engine.hazardActive ? Math.max(0, 1 - Math.hypot(side, Math.max(0, z - mudFront(engine.hazard))) / 40) * 1.2 : 0;
    setRiver(engine.paused ? 0 : Math.max(0.04, 0.8 * (1 - bank / 24), mud));
  });
  return null;
}
