import { useEffect, useMemo, useReducer, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import {
  BoxGeometry, CanvasTexture, Color, Euler, Float32BufferAttribute, Matrix4, MeshStandardMaterial, Quaternion, SRGBColorSpace, Sprite, SpriteMaterial, Vector3,
  type MeshBasicMaterial,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { DisasterEngine } from '../engine/DisasterEngine';
import { useRuntime } from '../engine/runtimeStore';
import type { MapObject, ObjectKind, Sprite as ObjectLook } from '../engine/types';
import { useGame } from '../../store/gameStore';
import { useT, type L } from '../../locales/i18n';
import { Model } from './Environment';
import { nearestObject } from './reach';
import { input, player, takePress, useWorld } from './state';
import { placeOf, type Vec3, type View, type World3DSpec } from './spec';

type Part = [color: string, size: Vec3, at: Vec3, rot?: Vec3];
const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1 });

/** Several coloured boxes as one mesh. */
function Parts({ parts }: { parts: Part[] }) {
  const geometry = useMemo(
    () =>
      mergeGeometries(
        parts.map(([color, size, at, rot]) => {
          const turn = new Quaternion().setFromEuler(new Euler(...(rot ?? [0, 0, 0])));
          const g = new BoxGeometry(...size).applyMatrix4(new Matrix4().compose(new Vector3(...at), turn, new Vector3(1, 1, 1)));
          const c = new Color(color).toArray();
          g.setAttribute('color', new Float32BufferAttribute(Array.from({ length: 24 }, () => c).flat(), 3));
          return g;
        }),
      ),
    [parts],
  );
  return <mesh geometry={geometry} material={paint} castShadow receiveShadow />;
}

function Glow({ color, size, at }: { color: string; size: Vec3; at: Vec3 }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
  );
}

const RED = '#9c2f28';
const DARK = '#1c2226';
const BRASS = '#a59a78';
const YELLOW = '#b08a2c';
const PANEL = '#8e918b';
const VAN: Part[] = [
  // Box body, cab, sloped windscreen
  [PANEL, [1.95, 1.75, 3.5], [0, 1.45, 0.7]],
  ['#7d807b', [1.97, 0.05, 3.52], [0, 2.34, 0.7]],
  [PANEL, [1.9, 0.85, 1.55], [0, 1, -1.72]],
  [PANEL, [1.8, 0.8, 0.9], [0, 1.75, -1.3], [0.36, 0, 0]],
  [DARK, [1.6, 0.6, 0.1], [0, 1.82, -1.78], [0.5, 0, 0]],
  // Side windows, stripe, seams
  ...[-0.98, 0.98].flatMap((x): Part[] => [
    [DARK, [0.02, 0.5, 0.7], [x * 0.93, 1.8, -1.2]],
    [DARK, [0.03, 0.45, 1], [x, 1.85, 1.4]],
    [RED, [0.03, 0.24, 3.5], [x, 1.28, 0.7]],
    ['#5c5f5b', [0.025, 1.6, 0.03], [x, 1.45, 0.3]],
    ['#5c5f5b', [0.025, 1.6, 0.03], [x, 1.45, -0.95]],
    ['#1a1c1d', [0.06, 0.5, 0.95], [x, 0.62, -1.6]],
    ['#1a1c1d', [0.06, 0.5, 0.95], [x, 0.62, 1.5]],
  ]),
  // Chassis, bumper, headlights, light bar
  ['#17191a', [1.7, 0.3, 4.9], [0, 0.48, 0]],
  ['#2b2e2f', [1.95, 0.22, 0.14], [0, 0.55, -2.54]],
  ['#b9b7a8', [0.3, 0.16, 0.04], [-0.66, 0.95, -2.5]],
  ['#b9b7a8', [0.3, 0.16, 0.04], [0.66, 0.95, -2.5]],
  [DARK, [1.5, 0.12, 0.3], [0, 2.42, -0.6]],
  // Rear doors standing open on a dark inside
  [PANEL, [0.9, 1.6, 0.06], [-1.3, 1.45, 2.72], [0, 0.7, 0]],
  [PANEL, [0.9, 1.6, 0.06], [1.3, 1.45, 2.72], [0, -0.7, 0]],
  ['#0e1011', [1.75, 1.5, 0.04], [0, 1.45, 2.46]],
];
const tyre = new MeshStandardMaterial({ color: '#141617', roughness: 0.95 });
const hub = new MeshStandardMaterial({ color: '#6d706d', roughness: 0.5, metalness: 0.6 });

function Wheel({ at }: { at: Vec3 }) {
  return (
    <group position={at} rotation={[0, 0, Math.PI / 2]}>
      <mesh material={tyre} castShadow>
        <cylinderGeometry args={[0.36, 0.36, 0.24, 20]} />
      </mesh>
      <mesh material={hub}>
        <cylinderGeometry args={[0.19, 0.19, 0.26, 14]} />
      </mesh>
    </group>
  );
}

const DOOR: Part[] = [
  ['#3a3d3c', [2.5, 2.6, 0.12], [0, 1.2, 0]],
  ['#54402c', [1.1, 2.3, 0.16], [-0.57, 1.1, 0.02]],
  ['#54402c', [1.1, 2.3, 0.16], [0.57, 1.1, 0.02]],
  [BRASS, [0.05, 0.3, 0.08], [-0.1, 1.05, 0.13]],
  [BRASS, [0.05, 0.3, 0.08], [0.1, 1.05, 0.13]],
];
const TERMINAL: Part[] = [['#3b444a', [0.5, 1.1, 0.35], [0, 0.55, 0]], ['#2a3136', [0.75, 0.55, 0.16], [0, 1.4, 0]], [RED, [0.75, 0.08, 0.2], [0, 1.72, 0]]];
const LOCKER: Part[] = [
  ['#4a5a5e', [0.9, 1.9, 0.5], [0, 0.9, 0]],
  ['#36434a', [0.02, 1.7, 0.02], [0, 0.95, 0.26]],
  [BRASS, [0.04, 0.16, 0.05], [0.08, 1, 0.27]],
  [BRASS, [0.04, 0.16, 0.05], [-0.08, 1, 0.27]],
];
const BAG: Part[] = [
  ['#6b3f4b', [0.34, 0.3, 0.2], [0.15, 0.13, 0.1], [0, 0.4, 0]],
  ['#3a4f6b', [0.26, 0.04, 0.19], [-0.15, 0.03, 0], [0, -0.3, 0]],
  ['#d8d2bf', [0.23, 0.035, 0.17], [-0.15, 0.065, 0], [0, -0.3, 0]],
];
const NOTE: Part[] = [['#e4dcc4', [0.24, 0.008, 0.32], [0, 0.006, 0], [0, 0.35, 0]], ['#7c2f28', [0.03, 0.02, 0.03], [0.05, 0.015, -0.12]]];
const KIT: Part[] = [['#b9b7ac', [0.42, 0.2, 0.3], [0, 0.1, 0]], [RED, [0.2, 0.01, 0.06], [0, 0.205, 0]], [RED, [0.06, 0.01, 0.2], [0, 0.206, 0]], [DARK, [0.14, 0.03, 0.04], [0, 0.12, 0.16]]];
const ANCHOR: Part[] = [
  ['#3a3f42', [0.5, 0.8, 0.4], [0, 0.4, 0]],
  [YELLOW, [0.7, 0.12, 0.12], [0, 0.86, 0]],
  [YELLOW, [0.1, 0.4, 0.1], [0.4, 0.95, 0]],
  ['#6a6f70', [0.28, 0.28, 0.5], [0, 0.55, 0]],
];
const LEVER: Part[] = [['#4b4f50', [0.16, 1.15, 0.16], [0, 0.55, 0]], [YELLOW, [0.4, 0.3, 0.12], [0, 1.15, 0.05]]];
const STEEL = '#70777a';
const MAST: Part[] = [
  [STEEL, [0.12, 6, 0.12], [0, 3, 0]],
  [STEEL, [1.4, 0.08, 0.08], [0, 4.6, 0]],
  ['#3f4a36', [1, 0.6, 0.7], [0.9, 0.3, 0.6]],
  ['#3f4a36', [1, 0.6, 0.7], [-0.9, 0.3, 0.5]],
];
const ESCAPE: Part[] = [[RED, [0.9, 0.28, 0.04], [0, 2.1, -0.85]]];
const BENCH: Part[] = [
  ['#6a5a44', [2.2, 0.07, 0.9], [0, 0.92, 0]],
  ...[-1, 1].flatMap((x): Part[] => [['#3d4448', [0.08, 0.9, 0.8], [x, 0.45, 0]]]),
  ['#3d4448', [1.9, 0.5, 0.04], [0, 1.4, -0.4]],
  ['#4b5560', [0.5, 0.3, 0.36], [-0.65, 1.1, -0.12]],
  [DARK, [0.36, 0.18, 0.02], [-0.65, 1.12, 0.07]],
  ['#7c2f28', [0.3, 0.16, 0.22], [0.1, 1.03, -0.15]],
  [BRASS, [0.02, 0.45, 0.02], [0.62, 1.15, -0.2], [0, 0, 0.35]],
  [BRASS, [0.26, 0.05, 0.12], [0.5, 1.36, -0.2], [0, 0, -0.2]],
  ['#2f5540', [0.34, 0.02, 0.24], [0.35, 0.97, 0.16], [0, 0.3, 0]],
];
/** Survival system console: sloped desk with two dead screens and one that still works. */
const CONSOLE: Part[] = [
  ['#4a5154', [1.5, 0.85, 0.6], [0, 0.42, 0]],
  ['#5d6467', [1.56, 0.08, 0.8], [0, 0.9, 0.06], [0.28, 0, 0]],
  ['#3a4043', [1.5, 0.75, 0.12], [0, 1.35, -0.26], [-0.12, 0, 0]],
  [DARK, [0.5, 0.42, 0.02], [-0.48, 1.38, -0.18], [-0.12, 0, 0]],
  [DARK, [0.3, 0.42, 0.02], [0.55, 1.38, -0.18], [-0.12, 0, 0]],
  ...[-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].map((x, i): Part => [i % 2 ? BRASS : '#23282a', [0.12, 0.03, 0.2], [x, 0.97, 0.12], [0.28, 0, 0]]),
];
const HATCH: Part[] = [
  ['#6b6d67', [1.9, 0.16, 1.9], [0, 0.04, 0]],
  ['#3c4346', [1.4, 0.08, 1.4], [0, 0.15, 0]],
  [YELLOW, [1.5, 0.02, 0.1], [0, 0.125, 0.82]],
  [YELLOW, [1.5, 0.02, 0.1], [0, 0.125, -0.82]],
  ['#7d8486', [0.5, 0.05, 0.05], [0, 0.24, 0.35]],
  ['#7d8486', [0.05, 0.08, 0.05], [0.22, 0.21, 0.35]],
  ['#7d8486', [0.05, 0.08, 0.05], [-0.22, 0.21, 0.35]],
  ['#2b3032', [0.1, 0.06, 1.3], [-0.62, 0.2, 0]],
];
/** A fallen radio mast: bent lattice, dish and a smashed case. */
const WRECK: Part[] = [
  ...[-0.14, 0.14].flatMap((z): Part[] => [[STEEL, [2.6, 0.05, 0.05], [-0.2, 0.42, z], [0, 0.2, 0.24]]]),
  ...[-1.1, -0.6, -0.1, 0.4, 0.9].map((x): Part => [STEEL, [0.04, 0.04, 0.34], [x - 0.15, 0.42 + x * 0.24, 0.02 - x * 0.2], [0, 0.2, 0]]),
  ['#9aa0a0', [0.8, 0.06, 0.7], [0.85, 0.25, 0.5], [0.5, 0.3, 0.2]],
  ['#4a5238', [0.6, 0.32, 0.42], [-0.35, 0.16, 0.6], [0, 0.5, 0]],
  ['#2f5540', [0.3, 0.02, 0.2], [0.1, 0.02, 0.85], [0, 0.9, 0]],
  ['#74736d', [0.5, 0.2, 0.4], [-1, 0.1, -0.3], [0.2, 0.4, 0.1]],
  ['#74736d', [0.35, 0.16, 0.3], [0.4, 0.08, -0.5], [0, 1.1, 0.2]],
];
/** Trail marker: a post with a reflective plate and a supply box. */
const MARKER_BOX: Part[] = [
  ['#5d4a35', [0.1, 1.5, 0.1], [0, 0.7, -0.12]],
  [YELLOW, [0.34, 0.22, 0.03], [0, 1.3, -0.05]],
  ['#7c2f28', [0.46, 0.28, 0.3], [0, 0.14, 0.12]],
  ['#d8d2bf', [0.2, 0.05, 0.31], [0, 0.2, 0.12]],
];
const GREEN = new Color('#5fe08a');
const canvas = new MeshStandardMaterial({ color: '#5a6048', roughness: 0.95, flatShading: true });

/** Safe zone: blinking mast and supply boxes, with two tents where there is a camp. */
function Beacon({ camp }: { camp: boolean }) {
  const lamp = useRef<MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    lamp.current?.color.copy(GREEN).multiplyScalar(Math.sin(clock.elapsedTime * 3.2) > 0 ? 1 : 0.2);
  });
  return (
    <>
      <Parts parts={MAST} />
      <mesh position={[0, 6.1, 0]}>
        <sphereGeometry args={[0.2, 12, 10]} />
        <meshBasicMaterial ref={lamp} toneMapped={false} />
      </mesh>
      <pointLight position={[0, 3.5, 1]} color="#a9e6b6" intensity={30} distance={22} decay={1.6} />
      {(camp ? [[-5, -1.5, 0.3], [5, -2, -0.4]] : []).map(([x, z, yaw]) => (
        <group key={x} position={[x, 0, z]} rotation={[0, yaw, 0]}>
          {/* A three-sided prism lying down, with a dark doorway facing the path. */}
          <mesh material={canvas} position={[0, 0.72, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[1.45, 1.45, 3.8, 3, 1]} />
          </mesh>
          <mesh position={[0, 0.5, 1.91]}>
            <circleGeometry args={[0.8, 3, Math.PI / 2]} />
            <meshStandardMaterial color="#14160f" roughness={1} />
          </mesh>
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider args={[0.75, 1, 1.9]} position={[0, 1, 0]} />
          </RigidBody>
        </group>
      ))}
    </>
  );
}

/** What stands at an object. It faces south (+Z), where the player usually comes from. */
function Look({ look, used }: { look: NonNullable<View['look']>; used: boolean }) {
  switch (look) {
    case 'car':
      return (
        <group rotation={[0, Math.PI / 2 + 0.15, 0]}>
          <Parts parts={VAN} />
          {[-0.88, 0.88].flatMap((x) => [-1.6, 1.5].map((z) => <Wheel key={`${x}${z}`} at={[x, 0.36, z]} />))}
          <Glow color="#ff5a36" size={[0.3, 0.12, 0.2]} at={[-0.5, 2.5, -0.6]} />
          <Glow color="#4f86ff" size={[0.3, 0.12, 0.2]} at={[0.5, 2.5, -0.6]} />
          <pointLight position={[0, 2.9, -0.6]} color="#ff7a50" intensity={9} distance={9} />
        </group>
      );
    case 'locker':
      return <Parts parts={LOCKER} />;
    case 'door':
      return (
        <group position={[0, 0, -0.55]}>
          <Parts parts={DOOR} />
        </group>
      );
    case 'terminal':
      return (
        <>
          <Parts parts={TERMINAL} />
          <Glow color={used ? '#33505a' : '#63c6dc'} size={[0.62, 0.4, 0.02]} at={[0, 1.42, 0.09]} />
        </>
      );
    case 'datapad':
      return <Parts parts={BAG} />;
    case 'note':
      return <Parts parts={NOTE} />;
    case 'kit':
      return used ? null : <Parts parts={KIT} />;
    case 'bridge':
      return <Parts parts={ANCHOR} />;
    case 'gate':
      return (
        <group position={[1.6, 0, 0]}>
          <Parts parts={LEVER} />
        </group>
      );
    case 'ladder':
      return <Parts parts={ESCAPE} />;
    case 'beacon':
    case 'mast':
      return <Beacon camp={look === 'beacon'} />;
    case 'desk':
      // A little larger than life, so that a crouching adult fits under it.
      return (
        <group scale={1.2}>
          <Model name="metal_office_desk" />
        </group>
      );
    case 'console':
      return (
        <>
          <Parts parts={CONSOLE} />
          <Glow color={used ? '#2c4a52' : '#e2a33c'} size={[0.42, 0.4, 0.02]} at={[0.05, 1.38, -0.175]} />
        </>
      );
    case 'bench':
      return <Parts parts={BENCH} />;
    case 'hatch':
      return <Parts parts={HATCH} />;
    case 'debris':
      return <Parts parts={WRECK} />;
    case 'pickup':
      return <Parts parts={MARKER_BOX} />;
    // Drawn by the mission's own scenery.
    case 'person':
    case 'breach':
    case 'none':
      return null;
    default:
      return (
        <>
          <Model name="wooden_crate_02" only="wooden_crate_02_crate" />
          <group position={used ? [0.4, 0.22, 0] : [0, 0, 0]} rotation={[0, 0, used ? -1.15 : 0]}>
            <group position={[0, used ? -0.42 : 0, 0]}>
              <Model name="wooden_crate_02" only="wooden_crate_02_lid" />
            </group>
          </group>
        </>
      );
  }
}

/** Half sizes of the objects that block the way. */
const SOLID: Partial<Record<ObjectLook, Vec3>> = {
  car: [2.45, 1.1, 1.05], crate: [0.26, 0.23, 0.58], locker: [0.45, 0.95, 0.25], terminal: [0.3, 0.8, 0.2], bridge: [0.3, 0.45, 0.25], beacon: [0.2, 3, 0.2],
  desk: [1.2, 0.47, 0.56], console: [0.78, 0.7, 0.35], bench: [1.1, 0.48, 0.45], pickup: [0.24, 0.5, 0.26], debris: [0.9, 0.2, 0.3],
};
const KIND_COLOR: Partial<Record<ObjectKind, string>> = { goal: '#7fc08a', decision: '#f0752e', item: '#ece8df', log: '#79cfdc', passage: '#7fc08a', sign: '#939a9c', cover: '#5fb4e6' };
const MARKER_HEIGHT: Partial<Record<ObjectLook, number>> = { car: 3.1, door: 2.9, locker: 2.3, terminal: 2.1, gate: 1.9, bridge: 1.6, ladder: 2.7, crate: 1.1, datapad: 0.8, beacon: 7, desk: 1.35, bench: 2, hatch: 1, debris: 1.5, pickup: 1.9, cave: 2.2, shelf: 2.7, console: 2.1, person: 1.2, breach: 2.2 };

function markerTexture(color: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.translate(32, 32);
  g.rotate(Math.PI / 4);
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(-19, -19, 38, 38);
  g.fillStyle = color;
  g.fillRect(-13, -13, 26, 26);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Small diamond above things worth walking to, in the same colours as the map. */
function Marker({ object, engine }: { object: MapObject; engine: DisasterEngine }) {
  const sprite = useMemo(() => {
    const material = new SpriteMaterial({ map: markerTexture(KIND_COLOR[object.kind] ?? '#ece8df'), transparent: true, depthWrite: false, fog: false, sizeAttenuation: false, toneMapped: false });
    const s = new Sprite(material);
    s.scale.setScalar(0.026);
    return s;
  }, [object.kind]);
  useEffect(() => () => sprite.material.dispose(), [sprite]);
  const height = MARKER_HEIGHT[object.sprite] ?? 1.5;
  // Supplies only show up close, so exploring still matters.
  const range = object.kind === 'goal' ? 60 : object.kind === 'decision' || object.kind === 'log' || object.kind === 'cover' ? 26 : 13;
  useFrame(({ clock }) => {
    const at = sprite.parent!.position;
    const d = Math.hypot(at.x - player.pos.x, at.z - player.pos.z);
    sprite.visible = d < (object.kind === 'cover' && !engine.shaking ? 8 : range) && (object.kind !== 'cover' || !useWorld.getState().under);
    sprite.material.opacity = Math.max(0, Math.min(1, (range - d) / 4));
    sprite.position.y = height + Math.sin(clock.elapsedTime * 2.2) * 0.06;
  });
  return <primitive object={sprite} />;
}

/** Name board on a building, in the current language. */
export function NameBoard({ text, at, yaw = 0, width = 3.6 }: { text: L; at: Vec3; yaw?: number; width?: number }) {
  const { p } = useT();
  const label = p(text);
  const map = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 96;
    const g = c.getContext('2d')!;
    g.fillStyle = '#22302f';
    g.fillRect(0, 0, 512, 96);
    g.fillStyle = '#cfc9b4';
    g.font = "600 58px 'Barlow Condensed', 'Noto Sans Devanagari', sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, 256, 52, 480);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [label]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position={at} rotation={[0, yaw, 0]}>
      <boxGeometry args={[width, (width * 96) / 512, 0.06]} />
      <meshStandardMaterial map={map} roughness={0.8} />
    </mesh>
  );
}

/** Re-render when the engine says the world changed (flags, pickups, opened gates). */
export function useWorldChanges(engine: DisasterEngine) {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => engine.on('world', bump), [engine]);
}

/** The scenario's own objects: models, markers, prompts, and E to interact. */
export function MissionObjects({ engine, spec }: { engine: DisasterEngine; spec: World3DSpec }) {
  useWorldChanges(engine);
  const flags = useGame((s) => s.progress.flags);
  const found = useGame((s) => s.progress.discoveries);
  const under = useWorld((s) => s.under);

  useFrame((_, dt) => {
    const rt = useRuntime.getState();
    if (rt.modal) {
      input.interact = 0;
      return;
    }
    const near = under ? null : nearestObject(engine, spec, player.pos);
    if (!near) {
      if (rt.prompt) rt.set({ prompt: null });
    } else {
      const locked = !engine.check(near.requires);
      if (rt.prompt?.id !== near.id || rt.prompt.locked !== locked) rt.set({ prompt: { id: near.id, kind: near.kind, label: near.label, locked } });
    }
    // Under a table, E means coming out again; useCover deals with it.
    if (under) return;
    if (!takePress(!!near, !!player.action?.lock, dt) || !near) return;
    const [x, , z] = placeOf(spec, near);
    player.facing = Math.atan2(x - player.pos.x, z - player.pos.z);
    if (near.kind === 'item' && !player.swimming) player.action = { clip: 'pickup', left: 0.6, lock: true };
    engine.interact(near);
  });

  return engine.cfg.objects.map((o) => {
    const got = o.kind === 'item' && flags.includes(`got:${engine.cfg.id}:${o.id}`);
    const read = o.kind === 'log' && found.includes(o.logId ?? '');
    const { yaw, look = o.sprite } = spec.views?.[o.id] ?? {};
    const half = look === 'none' || look === 'note' || look === 'kit' || under === o.id ? undefined : SOLID[look === 'mast' ? 'beacon' : look];
    return (
      <group key={o.id} position={placeOf(spec, o)} rotation={[0, yaw ?? 0, 0]}>
        <Look look={look} used={got || read} />
        {half && (
          <RigidBody type="fixed" colliders={false} rotation={[0, o.sprite === 'car' ? 0.15 : 0, 0]}>
            <CuboidCollider args={half} position={[0, half[1], 0]} />
          </RigidBody>
        )}
        {engine.objectActive(o) && !read && <Marker object={o} engine={engine} />}
      </group>
    );
  });
}
