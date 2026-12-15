import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment as Sky, useGLTF, useTexture } from '@react-three/drei';
import { ConvexHullCollider, CuboidCollider, CylinderCollider, RigidBody, useBeforePhysicsStep, type RapierRigidBody } from '@react-three/rapier';
import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DirectionalLight, Euler, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  Object3D, Quaternion, RepeatWrapping, SRGBColorSpace, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { plating } from '../../cinematic/plating';
import { asset } from './assets';
import type { Box, Prop, Surface } from './level';
import type { Mood, World3DSpec } from './spec';
import type { Quality } from './quality';
import { player } from './state';

/** Small seeded random generator, so the scenery is the same on every visit. */
function random(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// --------------------------------------------------------------- materials
const TEXTURED = { asphalt: ['asphalt_02', 4], brick: ['brick_wall_10', 2.6], concrete: ['concrete_wall_008', 3.2], mud: ['brown_mud_leaves_01', 3.5], rock: ['rock_face_03', 5], planks: ['weathered_planks', 2], floor: ['concrete_floor_worn_001', 3.2], plaster: ['plaster_grey_04', 4.2] } as const;
type Textured = keyof typeof TEXTURED;
const url = (name: string, map: string) => asset(`textures/${name}_${map}.webp`);

/** Materials for these boxes. Only the textures they use are downloaded. */
function useSurfaces(quality: Quality, boxes: Box[]) {
  const names = useMemo(() => {
    const used = new Set(boxes.map((b) => (b.hidden ? null : b.m)));
    return (Object.keys(TEXTURED) as Textured[]).filter((n) => used.has(n));
  }, [boxes]);
  const maps = useTexture(names.flatMap((n) => ['diffuse', 'nor_gl', 'arm'].map((m) => url(TEXTURED[n][0], m))));
  const wrapped = useMemo(() => {
    maps.forEach((t, i) => {
      t.wrapS = t.wrapT = RepeatWrapping;
      t.anisotropy = quality.anisotropy;
      if (i % 3 === 0) t.colorSpace = SRGBColorSpace;
      t.needsUpdate = true;
    });
    return maps;
  }, [maps, quality.anisotropy]);
  const surfaces = useMemo(() => {
    const out = {} as Record<Surface, MeshStandardMaterial>;
    names.forEach((n, i) => {
      const [map, normalMap, arm] = wrapped.slice(i * 3, i * 3 + 3);
      out[n] = new MeshStandardMaterial({ map, normalMap, roughnessMap: arm, aoMap: arm });
    });
    // Rain-soaked: darker and shinier than the dry scans.
    const tint: Record<Textured, [string, number]> = {
      asphalt: ['#8d9194', 0.62], concrete: ['#7f878c', 1], brick: ['#b5aaa2', 1], mud: ['#9a948a', 0.8], rock: ['#8b8a86', 1], planks: ['#9a8f80', 1], floor: ['#d8d6cf', 0.85], plaster: ['#b3b4ac', 1],
    };
    for (const n of names) {
      out[n].color.set(tint[n][0]);
      // The scan is dark; indoors it has to bounce some light.
      if (n === 'plaster') out[n].color.multiplyScalar(1.7);
      out[n].roughness = tint[n][1];
    }
    out.glass = new MeshStandardMaterial({ color: '#0c1215', roughness: 0.12, metalness: 0.5 });
    out.trim = new MeshStandardMaterial({ color: '#4b4c49', roughness: 0.85 });
    out.boards = new MeshStandardMaterial({ color: '#5d4a35', roughness: 0.95 });
    out.dado = new MeshStandardMaterial({ color: '#53665f', roughness: 0.6 });
    // The same plating as the ship in the opening film; drawn only where there is a wreck.
    const ship = boxes.some((b) => b.m === 'hull');
    const plates = ship ? [plating('colour'), plating('bump')] : [];
    plates.forEach((t) => t.repeat.set(0.28, 0.28));
    out.hull = new MeshStandardMaterial({ color: '#989d9e', roughness: 0.55, metalness: 0.4, map: plates[0] ?? null, bumpMap: plates[1] ?? null, bumpScale: 1.4 });
    out.scorch = new MeshStandardMaterial({ color: '#211f1d', roughness: 0.9, metalness: 0.2 });
    out.lining = new MeshStandardMaterial({ color: '#6d6f68', roughness: 0.92 });
    out.paint = new MeshStandardMaterial({ color: '#a5a294', roughness: 0.7 });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wrapped]);
  useEffect(
    () => () => {
      surfaces.hull.map?.dispose();
      surfaces.hull.bumpMap?.dispose();
      Object.values(surfaces).forEach((m) => m.dispose());
    },
    [surfaces],
  );
  return surfaces;
}

/** Box whose texture coordinates are in metres, so every wall shows bricks of the same size. */
function boxGeometry({ size: [w, h, d], at, rot, m }: Box) {
  const g = new BoxGeometry(w, h, d);
  const tile = m in TEXTURED ? TEXTURED[m as Textured][1] : 1;
  const uv = g.getAttribute('uv');
  // Face order in BoxGeometry: +x, -x, +y, -y, +z, -z, four vertices each.
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = dims[i >> 2];
    uv.setXY(i, (uv.getX(i) * u) / tile + at[0] * 0.13, (uv.getY(i) * v) / tile);
  }
  return g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...(rot ?? [0, 0, 0]))), new Vector3(1, 1, 1)));
}

function merged(boxes: Box[]) {
  const by = new Map<Surface, Box[]>();
  for (const b of boxes) if (!b.hidden) by.set(b.m, [...(by.get(b.m) ?? []), b]);
  return [...by].map(([m, list]) => [m, mergeGeometries(list.map(boxGeometry))] as const);
}

/** Streets, walls, stairs and ruins: one draw call per material, one collider per box. */
export function Buildings({ boxes, skyline, quality }: { boxes: Box[]; skyline: Box[]; quality: Quality }) {
  const surfaces = useSurfaces(quality, boxes);
  const near = useMemo(() => merged(boxes), [boxes]);
  const far = useMemo(() => (skyline.length ? merged(skyline)[0][1] : null), [skyline]);
  const silhouette = useMemo(() => new MeshStandardMaterial({ color: '#4a5256', roughness: 1 }), []);
  return (
    <>
      {near.map(([m, g]) => (
        <mesh key={m} geometry={g} material={surfaces[m]} castShadow={m !== 'glass' && m !== 'paint' && m !== 'asphalt'} receiveShadow />
      ))}
      {far && <mesh geometry={far} material={silhouette} />}
      <RigidBody type="fixed" colliders={false}>
        {boxes.map((b, i) => !b.ghost && <CuboidCollider key={i} args={[b.size[0] / 2, b.size[1] / 2, b.size[2] / 2]} position={b.at} rotation={b.rot ?? [0, 0, 0]} />)}
      </RigidBody>
    </>
  );
}

// ------------------------------------------------------------------ props
const propUrl = (name: string) => asset(`props/${name}.glb`);

/** A copy of a model with shadows on. Geometry and materials stay shared between copies. */
export function Model({ name, only }: { name: string; only?: string }) {
  const { scene } = useGLTF(propUrl(name), false, true);
  const copy = useMemo(() => {
    const src = only ? scene.getObjectByName(only)! : scene;
    const c = src.clone(true);
    // Pieces of a set are laid out side by side; centre a single piece.
    if (only) c.position.x = c.position.z = 0;
    c.traverse((o) => {
      if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
    });
    return c;
  }, [scene, only]);
  return <primitive object={copy} />;
}

const HALF: Record<Prop['model'], [number, number, number]> = {
  covered_car: [0.88, 0.68, 2.15],
  concrete_road_barrier: [0.77, 0.42, 0.28],
  street_lamp_01: [0.09, 1.9, 0.09],
  barrel_01: [0.28, 0.44, 0.28],
  steel_frame_shelves_03: [1.17, 1.15, 0.36],
  rock_face_01: [2.4, 1.7, 1.8],
};

/** Loose barrel: can be pushed, and floats off with the current once the water is deep enough. */
function Barrel({ p, water }: { p: Prop; water?: (x: number, z: number) => number }) {
  const body = useRef<RapierRigidBody>(null);
  const h = HALF.barrel_01;
  useBeforePhysicsStep((world) => {
    const b = body.current;
    if (!b || !water) return;
    const { x, y, z } = b.worldCom();
    const wet = Math.min(1, Math.max(0, (water(x, z) - y + h[1]) / (h[1] * 2)));
    if (!wet) return;
    const k = b.mass() * world.timestep * wet;
    const v = b.linvel();
    // Lifts twice its weight when fully under, so it settles half submerged. The drag pulls it along with the water.
    b.applyImpulse({ x: (0.6 - v.x) * k * 1.5, y: (9.81 * 2 - v.y * 4) * k, z: -v.z * k }, true);
  });
  return (
    <RigidBody ref={body} type="dynamic" colliders={false} position={p.at} rotation={[0, p.yaw, 0]} linearDamping={0.4} angularDamping={0.6}>
      <CylinderCollider args={[h[1], h[0]]} position={[0, h[1], 0]} mass={18} friction={0.8} />
      <Model name={p.model} />
    </RigidBody>
  );
}

export function Props({ items, water }: { items: Prop[]; water?: (x: number, z: number) => number }) {
  return items.map((p, i) => {
    if (p.dynamic) return <Barrel key={i} p={p} water={water} />;
    if (p.ghost)
      return (
        <group key={i} position={p.at} rotation={[0, p.yaw, 0]} scale={p.scale ?? 1}>
          <Model name={p.model} />
        </group>
      );
    const h = HALF[p.model];
    return (
      <RigidBody key={i} type="fixed" colliders={false} position={p.at} rotation={[0, p.yaw, 0]}>
        {p.model === 'barrel_01' ? <CylinderCollider args={[h[1], h[0]]} position={[0, h[1], 0]} /> : <CuboidCollider args={h} position={[0, h[1], 0]} />}
        <Model name={p.model} />
      </RigidBody>
    );
  });
}

/** Corner points of a model in metres. Rapier's automatic hulls can't read the compressed vertex format. */
function hullPoints(piece: Object3D) {
  const out: number[] = [];
  const v = new Vector3();
  piece.updateMatrix();
  const m = piece.matrix.clone().setPosition(0, piece.position.y, 0);
  piece.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const pos = o.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i += 7) out.push(...v.fromBufferAttribute(pos, i).applyMatrix4(m).toArray());
  });
  return new Float32Array(out);
}

function Rock({ at, yaw, scale, n }: World3DSpec['rocks'][number]) {
  const name = `rock_moss_set_01_rock0${n + 1}`;
  const { scene } = useGLTF(propUrl('rock_moss_set_01'), false, true);
  const points = useMemo(() => hullPoints(scene.getObjectByName(name)!).map((v) => v * scale), [scene, name, scale]);
  return (
    <RigidBody type="fixed" colliders={false} position={at} rotation={[0, yaw, 0]}>
      <ConvexHullCollider args={[points]} />
      <group scale={scale}>
        <Model name="rock_moss_set_01" only={name} />
      </group>
    </RigidBody>
  );
}

export const Rocks = ({ items }: { items: World3DSpec['rocks'] }) => items.map((r, i) => <Rock key={i} {...r} />);

/** Bare winter tree grown from tapered branches. */
function treeGeometry(seed: number) {
  const rnd = random(seed);
  const parts: BufferGeometry[] = [];
  const grow = (from: Vector3, dir: Vector3, len: number, r: number, depth: number) => {
    const to = from.clone().addScaledVector(dir, len);
    const g = new CylinderGeometry(r * 0.68, r, len, depth > 2 ? 7 : 4, 1, true);
    g.applyMatrix4(new Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir), new Vector3(1, 1, 1)));
    parts.push(g);
    if (!depth) return;
    const kids = depth > 3 ? 2 : 3;
    for (let i = 0; i < kids; i++) {
      const spread = 0.35 + rnd() * 0.5;
      const around = rnd() * Math.PI * 2;
      const next = dir.clone().add(new Vector3(Math.cos(around) * spread, 0.12 + rnd() * 0.15, Math.sin(around) * spread)).normalize();
      grow(to, next, len * (0.62 + rnd() * 0.22), r * 0.62, depth - 1);
    }
  };
  grow(new Vector3(), new Vector3((rnd() - 0.5) * 0.2, 1, (rnd() - 0.5) * 0.2).normalize(), 1.9, 0.16, 5);
  return mergeGeometries(parts);
}

export function Trees({ items }: { items: World3DSpec['trees'] }) {
  const bark = useMemo(() => new MeshStandardMaterial({ color: '#2b2520', roughness: 0.95 }), []);
  const shapes = useMemo(() => {
    const bySeed = new Map(items.map((t) => [t.seed, 0]).map(([seed]) => [seed, treeGeometry(seed)] as const));
    return items.map((t) => bySeed.get(t.seed)!);
  }, [items]);
  return (
    <>
      {items.map((t, i) => (
        <mesh key={i} geometry={shapes[i]} material={bark} position={t.at} scale={t.scale} castShadow />
      ))}
      <RigidBody type="fixed" colliders={false}>
        {items.map((t, i) => (
          <CylinderCollider key={i} args={[1.5, 0.18 * t.scale]} position={[t.at[0], t.at[1] + 1.4, t.at[2]]} />
        ))}
      </RigidBody>
    </>
  );
}

/** Grass on the given areas and rubble on others: [x0, x1, z0, z1] in metres. */
export function Scatter({ boxes, areas, height }: { boxes: Box[]; areas: World3DSpec['scatter']; height: (x: number, z: number) => number }) {
  const grass = useMemo(() => {
    const rnd = random(11);
    const blade = new Float32BufferAttribute(
      Array.from({ length: 9 }, () => {
        const a = rnd() * 6.28;
        const r = rnd() * 0.12;
        const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
        const lean = 0.06 + rnd() * 0.16;
        return [x - Math.sin(a) * 0.012, 0, z + Math.cos(a) * 0.012, x + Math.sin(a) * 0.012, 0, z - Math.cos(a) * 0.012, x + Math.cos(a) * lean, 0.18 + rnd() * 0.3, z + Math.sin(a) * lean];
      }).flat(),
      3,
    );
    const g = new BufferGeometry().setAttribute('position', blade);
    g.setAttribute('normal', new Float32BufferAttribute(Array.from({ length: 27 }, () => [0, 1, 0]).flat(), 3));
    const mesh = new InstancedMesh(g, new MeshStandardMaterial({ color: '#6d6a45', roughness: 1, side: 2 }), areas.grass.length ? 2600 : 0);
    const chips = new InstancedMesh(new BoxGeometry(1, 0.6, 0.8), new MeshStandardMaterial({ color: '#6f6c66', roughness: 0.95 }), areas.chips.length ? 420 : 0);
    const o = new Object3D();
    const tint = new Color();
    const solid = boxes.filter((b) => b.m !== 'mud' && b.size[1] > 0.35 && b.size[0] < 60 && !b.hidden && (!b.ghost || b.size[1] > 2));
    const clear = (x: number, z: number) => !solid.some((b) => b.at[1] + b.size[1] / 2 > height(x, z) + 0.1 && b.at[1] - b.size[1] / 2 < height(x, z) + 2 && Math.abs(x - b.at[0]) < b.size[0] / 2 && Math.abs(z - b.at[2]) < b.size[2] / 2);
    const spot = (list: number[][]): [number, number] => {
      const size = list.map(([x0, x1, z0, z1]) => (x1 - x0) * (z1 - z0));
      for (;;) {
        let pick = rnd() * size.reduce((a, b) => a + b, 0);
        const [x0, x1, z0, z1] = list[size.findIndex((v) => (pick -= v) <= 0)] ?? list[0];
        const x = x0 + rnd() * (x1 - x0);
        const z = z0 + rnd() * (z1 - z0);
        if (clear(x, z)) return [x, z];
      }
    };
    for (let i = 0; i < mesh.count; i++) {
      const [x, z] = spot(areas.grass);
      o.position.set(x, height(x, z) - 0.02, z);
      o.rotation.set(0, rnd() * 6.28, 0);
      o.scale.setScalar(0.6 + rnd() * 1.1);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, tint.setHSL(0.11 + rnd() * 0.06, 0.2 + rnd() * 0.15, 0.4 + rnd() * 0.3));
    }
    for (let i = 0; i < chips.count; i++) {
      const [x, z] = spot(areas.chips);
      const size = 0.04 + rnd() ** 3 * 0.26;
      o.position.set(x, height(x, z) + size * 0.2, z);
      o.rotation.set(rnd(), rnd() * 6.28, rnd());
      o.scale.setScalar(size);
      o.updateMatrix();
      chips.setMatrixAt(i, o.matrix);
    }
    mesh.receiveShadow = chips.receiveShadow = chips.castShadow = true;
    return [mesh, chips];
  }, [boxes, areas, height]);
  return grass.map((m, i) => <primitive key={i} object={m} />);
}

/** Standing water: flat, dark and mirror-smooth so it picks up the sky. */
export function Puddles({ spots }: { spots: number[][] }) {
  const { geometry, material } = useMemo(() => {
    const rnd = random(5);
    const g = mergeGeometries(
      spots.map(([x, z, r]) => {
        const n = 26;
        const phase = rnd() * 6;
        // Solid middle ring, fading out to the rim.
        const p = [0, 0, 0];
        const rgba = [1, 1, 1, 1];
        const index: number[] = [];
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          const k = r * (0.75 + 0.16 * Math.sin(a * 3 + phase) + 0.09 * Math.sin(a * 5 - phase * 2));
          const [x1, z1] = [Math.cos(a) * k * 0.8, -Math.sin(a) * k * 1.25];
          p.push(x1 * 0.7, 0, z1 * 0.7, x1, 0, z1);
          rgba.push(1, 1, 1, 1, 1, 1, 1, 0);
          const [a0, a1] = [1 + i * 2, 1 + ((i + 1) % n) * 2];
          index.push(0, a0, a1, a0, a0 + 1, a1 + 1, a0, a1 + 1, a1);
        }
        const s = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(p, 3));
        s.setAttribute('color', new Float32BufferAttribute(rgba, 4));
        s.setIndex(index);
        s.computeVertexNormals();
        return s.translate(x, Math.abs(x) > 8 ? 0.112 : 0.012, z);
      }),
    );
    return { geometry: g, material: new MeshStandardMaterial({ color: '#0b1013', roughness: 0.1, transparent: true, opacity: 0.55, vertexColors: true, depthWrite: false }) };
  }, [spots]);
  return <mesh geometry={geometry} material={material} receiveShadow />;
}

// --------------------------------------------------------------- lighting
const SUN = new Vector3(-26, 30, 18);

/** Lightning: 0 to 1, set by the storm. */
export const flash = { level: 0 };

/** Sky light, one shadow-casting sun that follows the player, and street lamps, of which the first `lit` light up the ground. */
export function Lighting({ quality, mood, lamps, lit = quality.lampLights }: { quality: Quality; mood: Mood; lamps: Prop[]; lit?: number }) {
  const sun = useRef<DirectionalLight>(null);
  const { scene } = useThree();
  useEffect(() => {
    const l = sun.current;
    if (!l) return;
    flash.level = 0;
    scene.add(l.target);
    return () => void scene.remove(l.target);
  }, [scene]);
  useFrame(() => {
    const l = sun.current;
    if (!l) return;
    // Whole metres, so shadow edges don't crawl while walking.
    const [x, y, z] = [Math.round(player.pos.x), Math.round(player.pos.y), Math.round(player.pos.z)];
    l.position.set(x + SUN.x, y + SUN.y, z + SUN.z);
    l.target.position.set(x, y, z);
    l.intensity = mood.sunPower + flash.level * 5;
    scene.backgroundIntensity = mood.sky * (1 + flash.level * 3);
    scene.environmentIntensity = mood.ambient * (1 + flash.level * 2);
  });
  return (
    <>
      <color attach="background" args={[mood.fog]} />
      <fog attach="fog" args={[mood.fog, mood.fogNear, Math.min(quality.far, mood.fogFar ?? Infinity)]} />
      <Sky files={asset('sky.hdr')} background backgroundIntensity={mood.sky} environmentIntensity={mood.ambient} backgroundBlurriness={0.04} />
      <directionalLight
        ref={sun}
        color={mood.sun}
        intensity={mood.sunPower}
        castShadow={quality.shadow > 0}
        shadow-mapSize={[quality.shadow || 512, quality.shadow || 512]}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-camera-near={1}
        shadow-camera-far={90}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      {lamps.map((p, i) => (
        <group key={i} position={[p.at[0], p.at[1] + 3.45, p.at[2]]}>
          {i < lit && <pointLight color="#ffb765" intensity={16} distance={13} decay={1.9} />}
          <mesh>
            <sphereGeometry args={[0.07, 10, 8]} />
            <meshBasicMaterial color="#ffd9a0" toneMapped={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}
