import { useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BoxGeometry, BufferGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Euler, Float32BufferAttribute, LatheGeometry, Matrix4, MeshBasicMaterial, MeshStandardMaterial,
  Quaternion, RepeatWrapping, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, type Group,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { plating, random } from './plating';

type V3 = [number, number, number];
function solarCells() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0b1526';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      g.fillStyle = (x + y) % 3 ? '#10203c' : '#142a4d';
      g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
      g.fillStyle = 'rgba(150,165,190,0.25)';
      g.fillRect(x * 32 + 10, y * 32, 1, 32);
      g.fillRect(x * 32 + 21, y * 32, 1, 32);
    }
  g.fillStyle = '#8d8a7c';
  g.fillRect(0, 0, 256, 3);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function lettering() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(28,32,34,0.92)';
  g.font = "700 138px 'Barlow Condensed', 'Arial Narrow', sans-serif";
  g.textBaseline = 'middle';
  g.fillText('AURORA-7', 8, 84);
  g.font = "600 46px 'Barlow Condensed', 'Arial Narrow', sans-serif";
  g.fillText('RESEARCH VESSEL', 560, 62);
  g.fillText('NO STEP  ///', 560, 112);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const place = (g: BufferGeometry, at: V3, rot: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]) =>
  g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...rot)), new Vector3(...scale)));
const box = (size: V3, at: V3, rot?: V3) => place(new BoxGeometry(...size), at, rot);
/** Cylinder along the ship (z). */
const tube = (r0: number, r1: number, length: number, z: number, seg = 40, uv: [number, number] = [4, 1]) => {
  const g = new CylinderGeometry(r0, r1, length, seg, 1);
  const a = g.getAttribute('uv');
  for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * uv[0], a.getY(i) * uv[1]);
  return place(g, [0, 0, z], [Math.PI / 2, 0, 0]);
};
const rod = (a: V3, b: V3, w: number) => {
  const [p, q] = [new Vector3(...a), new Vector3(...b)];
  const d = q.clone().sub(p);
  const g = new BoxGeometry(w, d.length(), w);
  return g.applyMatrix4(new Matrix4().compose(p.add(q).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()), new Vector3(1, 1, 1)));
};

/** Every static part, merged by material. The bow points to -z; one unit is a metre, the ship is about 62 m long. */
function shipGeometry() {
  const rnd = random(4021);
  const hull: BufferGeometry[] = [];
  const dark: BufferGeometry[] = [];
  const foil: BufferGeometry[] = [];
  const panels: BufferGeometry[] = [];
  const white: BufferGeometry[] = [];
  const windows: BufferGeometry[] = [];
  const ring: BufferGeometry[] = [];
  const ringDark: BufferGeometry[] = [];
  const ringLit: BufferGeometry[] = [];
  // The left solar wing is separate: it tears off in the film.
  const tornPanels: BufferGeometry[] = [];
  const tornFrame: BufferGeometry[] = [];

  // Bow: command module, stepped neck, docking collar
  hull.push(tube(2.1, 3.1, 3.2, -27.5, 64, [8, 1.5]), tube(3.1, 3.1, 7.5, -22.1, 64, [8, 3]), tube(3.1, 2.4, 1.4, -17.6), tube(2.4, 2.4, 5, -14.4, 48, [6, 2]));
  dark.push(tube(1.1, 1.5, 1.4, -29.6, 24), tube(3.2, 3.2, 0.35, -18.2), tube(3.2, 3.2, 0.3, -25.9), tube(2.55, 2.55, 0.3, -12));
  dark.push(place(new TorusGeometry(1.15, 0.14, 8, 28), [0, 0, -30.4]));
  // Windows of the command deck and a row of cabin ports
  for (let i = -3; i <= 3; i++) windows.push(box([0.62, 0.36, 0.08], [Math.sin(i * 0.24) * 2.62, Math.cos(i * 0.24) * 2.62, -27.4], [0.28, 0, -i * 0.24]));
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) if ((i * 5 + side) % 4) windows.push(box([0.05, 0.28, 0.42], [side * 3.1, 0.35, -25 + i * 0.95]));
  // Equipment boxes, pipes and handrails all over the modules
  for (let i = 0; i < 330; i++) {
    const a = rnd() * 6.283;
    const z = -25.6 + rnd() * 7.2;
    const s = 0.12 + rnd() ** 2 * 0.75;
    (rnd() < 0.6 ? hull : dark).push(place(new BoxGeometry(s, 0.1 + rnd() * 0.28, s * (0.6 + rnd() * 1.8)), [Math.cos(a) * 3.14, Math.sin(a) * 3.14, z], [0, 0, a - Math.PI / 2]));
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.2;
    dark.push(rod([Math.cos(a) * 3.22, Math.sin(a) * 3.22, -25.6], [Math.cos(a) * 3.22, Math.sin(a) * 3.22, -18.6], 0.07));
  }

  // Spine: square lattice truss to the engines
  const T = 1.05;
  for (const [x, y] of [[-T, -T], [T, -T], [T, T], [-T, T]] as const) dark.push(rod([x, y, -12], [x, y, 20], 0.17));
  for (let z = -12; z < 20; z += 2) {
    const c: [number, number][] = [[-T, -T], [T, -T], [T, T], [-T, T]];
    for (let k = 0; k < 4; k++) {
      const [a, b] = [c[k], c[(k + 1) % 4]];
      dark.push(rod([a[0], a[1], z], [b[0], b[1], z], 0.1), rod([a[0], a[1], z], [b[0], b[1], z + 2], 0.08));
    }
  }
  white.push(rod([0.35, 0.3, -12], [0.35, 0.3, 20], 0.28), rod([-0.4, -0.2, -12], [-0.4, -0.2, 20], 0.2));
  // Propellant tanks wrapped in foil, in two rings of four
  for (const z of [4.5, 11.5]) for (let k = 0; k < 4; k++) {
    const a = k * (Math.PI / 2) + Math.PI / 4;
    const at: V3 = [Math.cos(a) * 3.15, Math.sin(a) * 3.15, z];
    foil.push(place(new SphereGeometry(1.55, 28, 18), at, [0, 0, 0], [1, 1, 1.85]));
    dark.push(place(new TorusGeometry(1.58, 0.07, 6, 30), [at[0], at[1], z - 1]), place(new TorusGeometry(1.58, 0.07, 6, 30), [at[0], at[1], z + 1]));
    dark.push(rod([Math.cos(a) * 1.3, Math.sin(a) * 1.3, z - 1], at, 0.12), rod([Math.cos(a) * 1.3, Math.sin(a) * 1.3, z + 1], at, 0.12));
  }
  // Radiators above and below, ribbed
  for (const side of [-1, 1]) {
    white.push(box([0.09, 8.5, 9], [0, side * 6.6, 14]));
    for (let i = 0; i < 12; i++) dark.push(box([0.16, 8.5, 0.07], [0, side * 6.6, 9.7 + i * 0.78]));
    dark.push(rod([0, side * 1, 14], [0, side * 2.6, 14], 0.3));
  }
  // Engine block and three bells
  hull.push(tube(2.3, 3.4, 4.4, 22.4, 40, [4, 1]), tube(3.4, 3.4, 1.4, 25.2, 40, [4, 0.5]));
  for (let i = 0; i < 70; i++) {
    const a = rnd() * 6.283;
    const s = 0.15 + rnd() * 0.5;
    dark.push(place(new BoxGeometry(s, 0.35, s * 2), [Math.cos(a) * 3.35, Math.sin(a) * 3.35, 24.4 + rnd() * 1.4], [0, 0, a - Math.PI / 2]));
  }
  const bell = Array.from({ length: 14 }, (_, i) => new Vector2(0.45 + 1.15 * Math.sqrt(i / 13), -(i / 13) * 3.1));
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + 0.5;
    dark.push(place(new LatheGeometry(bell, 32), [Math.cos(a) * 1.75, Math.sin(a) * 1.75, 25.9], [-Math.PI / 2, 0, 0]));
  }
  // Long-range dish on a boom
  dark.push(rod([0, 2, -13.5], [2.8, 6.4, -13.5], 0.16));
  const dish = Array.from({ length: 12 }, (_, i) => new Vector2((i / 11) * 2.5, (i / 11) ** 2 * 0.85));
  white.push(place(new LatheGeometry(dish, 40), [2.8, 6.4, -13.5], [-0.9, 0, -0.5]));
  dark.push(rod([2.8, 6.4, -13.5], [3.5, 7.6, -14.8], 0.06));

  // Solar wings
  for (const side of [-1, 1]) {
    const [cells, frame] = side < 0 ? [tornPanels, tornFrame] : [panels, dark];
    dark.push(rod([side * 1, 0, -7.5], [side * 4, 0, -7.5], 0.22));
    for (let i = 0; i < 6; i++) {
      const g = new BoxGeometry(3.5, 0.06, 7.4);
      const uv = g.getAttribute('uv');
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 2, uv.getY(k) * 4);
      cells.push(place(g, [side * (5.9 + i * 3.72), 0, -7.5]));
      frame.push(box([0.12, 0.14, 7.6], [side * (4.05 + i * 3.72), 0, -7.5]));
    }
    frame.push(rod([side * 4, 0.05, -7.5], [side * 26.5, 0.05, -7.5], 0.16));
  }

  // Habitat ring: turned around the spine by the component
  const R = 9;
  const torus = new TorusGeometry(R, 1.15, 18, 96);
  const uv = torus.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 22, uv.getY(i) * 3);
  ring.push(torus);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    ring.push(place(new CylinderGeometry(0.42, 0.42, R - 1.6, 14), [(Math.cos(a) * (R - 1)) / 2 + Math.cos(a) * 0.6, (Math.sin(a) * (R - 1)) / 2 + Math.sin(a) * 0.6, 0], [0, 0, a - Math.PI / 2]));
  }
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * 6.283;
    ringDark.push(place(place(new TorusGeometry(1.19, 0.06, 6, 20), [0, 0, 0], [Math.PI / 2, 0, 0]), [Math.cos(a) * R, Math.sin(a) * R, 0], [0, 0, a]));
    if (k % 5 !== 2) for (const s of [-1, 1]) ringLit.push(place(new BoxGeometry(0.7, 0.2, 0.06), [Math.cos(a + 0.1) * R, Math.sin(a + 0.1) * R, s * 1.14], [0, 0, a + 0.1 + Math.PI / 2]));
  }
  ringDark.push(tube(1.7, 1.7, 2.2, 0, 30));

  const join = (list: BufferGeometry[]) =>
    mergeGeometries(
      list.map((g) => {
        const n = g.index ? g.toNonIndexed() : g;
        if (!n.getAttribute('uv')) n.setAttribute('uv', new Float32BufferAttribute(new Float32Array(n.getAttribute('position').count * 2), 2));
        return n;
      }),
    );
  return { hull: join(hull), dark: join(dark), foil: join(foil), panels: join(panels), white: join(white), windows: join(windows), ring: join(ring), ringDark: join(ringDark), ringLit: join(ringLit), tornPanels: join(tornPanels), tornFrame: join(tornFrame) };
}

/** What changes during the film. Written by the director every frame. */
export interface ShipState {
  /** 0: normal power, 1: emergency lighting. */
  emergency: number;
  thrust: number;
  /** 0 to 1: the left solar wing tearing off. */
  torn: number;
}

/** AURORA-7, built from simple shapes with drawn hull plating. */
export function Ship({ state }: { state: RefObject<ShipState> }) {
  const ring = useRef<Group>(null);
  const wing = useRef<Group>(null);
  const parts = useMemo(() => {
    const g = shipGeometry();
    const [map, bump] = [plating('colour'), plating('bump')];
    const hull = new MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.6, roughness: 0.58, metalness: 0.35 });
    return {
      g,
      hull,
      dark: new MeshStandardMaterial({ color: '#3b4043', roughness: 0.55, metalness: 0.65 }),
      foil: new MeshStandardMaterial({ color: '#a58a55', roughness: 0.36, metalness: 0.8, bumpMap: bump, bumpScale: 3 }),
      white: new MeshStandardMaterial({ color: '#c9cbc8', roughness: 0.7, side: DoubleSide }),
      panels: new MeshStandardMaterial({ map: solarCells(), roughness: 0.28, metalness: 0.55 }),
      lit: new MeshBasicMaterial({ color: '#ffe2ad', toneMapped: false }),
      name: new MeshStandardMaterial({ map: lettering(), transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }),
      beacon: new MeshBasicMaterial({ color: '#ff3524', toneMapped: false }),
      flame: new MeshBasicMaterial({ color: '#9fd0ff', toneMapped: false, transparent: true, opacity: 0.9 }),
    };
  }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const s = state.current;
    if (ring.current) ring.current.rotation.z = t * 0.16;
    // Bends back, snaps, and tumbles away.
    const k = s.torn;
    if (wing.current) {
      wing.current.position.set(-4 - Math.max(0, k - 0.25) * 22, Math.max(0, k - 0.25) ** 2 * 26, k * 8 + Math.max(0, k - 0.25) ** 2 * 55);
      wing.current.rotation.set(Math.max(0, k - 0.25) * 2.6, -Math.min(k, 0.25) * 2.4 - Math.max(0, k - 0.25) * 1.5, Math.max(0, k - 0.25) * 2.1);
    }
    const dying = s.emergency > 0 && Math.sin(t * 23) + Math.sin(t * 7.1) > 0.2;
    parts.lit.color.set(s.emergency > 0.5 ? (dying ? '#7a1710' : '#1c0504') : '#ffe2ad');
    const blink = Math.sin(t * (s.emergency > 0.5 ? 7 : 2.2)) > 0.75 ? 1 : 0.08;
    parts.beacon.color.set('#ff3524').multiplyScalar(blink * 2.2);
    parts.flame.color.set('#9fd0ff').multiplyScalar(0.05 + s.thrust * (1.6 + Math.sin(t * 40) * 0.2));
  });
  const { g } = parts;
  return (
    <group>
      <mesh geometry={g.hull} material={parts.hull} castShadow receiveShadow />
      <mesh geometry={g.dark} material={parts.dark} castShadow receiveShadow />
      <mesh geometry={g.foil} material={parts.foil} castShadow receiveShadow />
      <mesh geometry={g.white} material={parts.white} castShadow receiveShadow />
      <mesh geometry={g.panels} material={parts.panels} castShadow receiveShadow />
      <group ref={wing}>
        <group position={[4, 0, 0]}>
          <mesh geometry={g.tornPanels} material={parts.panels} castShadow receiveShadow />
          <mesh geometry={g.tornFrame} material={parts.dark} castShadow />
        </group>
      </group>
      <mesh geometry={g.windows} material={parts.lit} />
      {[-1, 1].map((side) => (
        <mesh key={side} material={parts.name} position={[side * 2.46, 0.1, -14.5]} rotation={[0, (side * Math.PI) / 2, 0]}>
          <planeGeometry args={[4.5, 0.7]} />
        </mesh>
      ))}
      <group ref={ring} position={[0, 0, -2.5]}>
        <mesh geometry={g.ring} material={parts.hull} castShadow receiveShadow />
        <mesh geometry={g.ringDark} material={parts.dark} castShadow receiveShadow />
        <mesh geometry={g.ringLit} material={parts.lit} />
      </group>
      <group>
        {[[0, 3.4, -18], [0, -3.4, -18], [26.7, 0, -7.5], [0, 3.8, 25]].map((p) => (
          <mesh key={p.join()} material={parts.beacon} position={p as V3}>
            <sphereGeometry args={[0.13, 8, 6]} />
          </mesh>
        ))}
      </group>
      {[0, 1, 2].map((k) => (
        <mesh key={k} material={parts.flame} position={[Math.cos(k * 2.094 + 0.5) * 1.75, Math.sin(k * 2.094 + 0.5) * 1.75, 27.2]} rotation={[0, 0, 0]}>
          <circleGeometry args={[1, 24]} />
        </mesh>
      ))}
    </group>
  );
}
