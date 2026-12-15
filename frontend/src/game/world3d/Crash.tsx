import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import {
  AdditiveBlending, AnimationMixer, BufferAttribute, BufferGeometry, CylinderGeometry, DynamicDrawUsage, LatheGeometry, Mesh, MeshStandardMaterial, NormalBlending, Object3D, Points, ShaderMaterial,
  TorusGeometry, Vector2, type PointLight,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { DisasterEngine } from '../engine/DisasterEngine';
import type { MapObject } from '../engine/types';
import { PX_PER_M } from '../engine/units';
import { useGame } from '../../store/gameStore';
import { asset } from './assets';
import { useWorldChanges } from './MissionObjects';
import type { World3DSpec } from './spec';

const N = { flame: 190, smoke: 46, ember: 46 };

/** One burning area: flames, sparks, a column of smoke and a flickering light. Everything moves in the vertex shader. */
function Fire({ at, size, engine, light }: { at: [number, number, number]; size: [number, number]; engine: DisasterEngine; light: boolean }) {
  const lamp = useRef<PointLight>(null);
  const { flames, smoke, time } = useMemo(() => {
    const time = { value: 0 };
    const cloud = (count: number, seedBase: number, kind: 'fire' | 'smoke') => {
      const pos = new Float32Array(count * 3);
      const seed = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) {
        const r = (k: number) => Math.abs((Math.sin((i + seedBase) * 12.9898 + k * 78.233) * 43758.5453) % 1);
        // Denser in the middle, so it doesn't look like a rectangle.
        pos.set([(r(1) + r(2) - 1) * size[0] * 0.5, 0, (r(3) + r(4) - 1) * size[1] * 0.5], i * 3);
        seed.set([r(5), r(6), r(7), kind === 'fire' && i >= N.flame ? 1 : 0], i * 4);
      }
      const g = new BufferGeometry().setAttribute('position', new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage)).setAttribute('seed', new BufferAttribute(seed, 4));
      const m = new ShaderMaterial({
        transparent: true, depthWrite: false, blending: kind === 'fire' ? AdditiveBlending : NormalBlending, uniforms: { time, scale: { value: 700 } },
        vertexShader: `uniform float time, scale; attribute vec4 seed; varying float vAge; varying float vSeed; varying float vSpark;
          void main() {
            float life = ${kind === 'fire' ? 'mix(0.75 + seed.x * 0.6, 1.6 + seed.x, seed.w)' : '7.0 + seed.x * 3.0'};
            float age = fract(time / life + seed.y);
            vec3 p = position;
            ${kind === 'fire'
              ? `float h = mix(1.5 + seed.z * 2.3, 4.5 + seed.z * 3.5, seed.w);
                 p.y += age * h; p.xz *= 1.0 - age * 0.55 * (1.0 - seed.w);
                 p.x += sin(time * 5.0 + seed.y * 40.0) * 0.14 * age + seed.w * sin(time * 2.0 + seed.x * 30.0) * 0.7 * age; p.z += cos(time * 4.2 + seed.x * 40.0) * 0.12 * age;`
              : `p.y += 1.2 + age * 13.0; p.xz *= 0.5; p.x += age * age * 5.0 + sin(time * 0.6 + seed.y * 20.0) * age * 0.9; p.z += sin(time * 0.5 + seed.x * 20.0) * age * 0.9;`}
            vec4 v = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * v;
            float size = ${kind === 'fire' ? 'mix((0.95 + seed.z * 0.95) * (1.0 - age * 0.6), 0.04, seed.w)' : '1.3 + age * 4.2'};
            gl_PointSize = min(${kind === 'fire' ? '420.0' : '620.0'}, scale * size / max(0.2, -v.z));
            vAge = age; vSeed = seed.x; vSpark = seed.w;
          }`,
        fragmentShader:
          kind === 'fire'
            ? `varying float vAge, vSeed, vSpark;
               void main() { vec2 q = gl_PointCoord - 0.5; float d = length(q * vec2(1.35, 1.0)) * 2.0; float a = smoothstep(1.0, 0.0, d); a *= a;
                 vec3 c = mix(vec3(1.0, 0.72, 0.3), vec3(1.0, 0.2, 0.03), smoothstep(0.0, 0.75, vAge));
                 gl_FragColor = vec4(c * mix(1.0, 2.5, vSpark), a * (1.0 - vAge) * smoothstep(0.0, 0.1, vAge) * mix(0.5, 1.0, vSpark));
                 #include <colorspace_fragment>
               }`
            : `varying float vAge, vSeed, vSpark;
               void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.1, d) * smoothstep(0.0, 0.12, vAge) * pow(1.0 - vAge, 1.4) * 0.3;
                 vec3 c = mix(vec3(0.16, 0.075, 0.03), vec3(0.035, 0.04, 0.045), smoothstep(0.0, 0.3, vAge)); gl_FragColor = vec4(c, a);
                 #include <colorspace_fragment>
               }`,
      });
      const p = new Points(g, m);
      p.frustumCulled = false;
      return p;
    };
    return { flames: cloud(N.flame + N.ember, 1, 'fire'), smoke: cloud(N.smoke, 500, 'smoke'), time };
  }, [size]);
  useEffect(
    () => () => {
      for (const p of [flames, smoke]) {
        p.geometry.dispose();
        (p.material as ShaderMaterial).dispose();
      }
    },
    [flames, smoke],
  );
  useFrame(({ gl, clock }, dt) => {
    if (!engine.paused) time.value += Math.min(dt, 0.1);
    const scale = gl.domElement.height * 0.9;
    for (const p of [flames, smoke]) (p.material as ShaderMaterial).uniforms.scale.value = scale;
    const t = clock.elapsedTime;
    if (lamp.current) lamp.current.intensity = 70 + Math.sin(t * 13) * 9 + Math.sin(t * 7.7 + 1) * 12 + Math.sin(t * 23) * 6;
  });
  return (
    <group position={at}>
      <primitive object={smoke} />
      <primitive object={flames} />
      {light && <pointLight ref={lamp} position={[0, 1.7, 0]} color="#ff8438" distance={30} decay={1.6} />}
    </group>
  );
}

/** Every burning danger zone of the scenario. */
export function Fires({ engine, spec }: { engine: DisasterEngine; spec: World3DSpec }) {
  const list = useMemo(
    () =>
      engine.cfg.dangerZones
        .filter((z) => z.kind === 'fire')
        .map((z) => {
          const [cx, cy] = [z.x + z.w / 2, z.y + z.h / 2];
          return { id: z.id, at: [cx / PX_PER_M, spec.surface(cx, cy), cy / PX_PER_M] as [number, number, number], size: [z.w / PX_PER_M, z.h / PX_PER_M] as [number, number] };
        }),
    [engine, spec],
  );
  return list.map((f) => <Fire key={f.id} at={f.at} size={f.size} engine={engine} light />);
}

/** The main engine, ripped off and burning: a ribbed drum with its bell pointing at the sky. */
export function EngineBlock({ at }: { at: [number, number, number] }) {
  const { body, bell } = useMemo(() => {
    const parts: BufferGeometry[] = [new CylinderGeometry(1.9, 2.1, 5.2, 28, 1)];
    for (let i = 0; i < 6; i++) parts.push(new TorusGeometry(2.08, 0.09, 8, 36).rotateX(Math.PI / 2).translate(0, -2.1 + i * 0.8, 0));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      parts.push(new CylinderGeometry(0.07, 0.07, 4.6, 6).translate(Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2));
    }
    const curve = Array.from({ length: 16 }, (_, i) => new Vector2(0.7 + 1.5 * Math.sqrt(i / 15), (i / 15) * 2.9));
    return { body: mergeGeometries(parts.map((g) => g.toNonIndexed())), bell: new LatheGeometry(curve, 36).translate(0, 2.6, 0) };
  }, []);
  const metal = useMemo(() => new MeshStandardMaterial({ color: '#3a3a39', roughness: 0.62, metalness: 0.55 }), []);
  const burnt = useMemo(() => new MeshStandardMaterial({ color: '#574437', roughness: 0.5, metalness: 0.7, side: 2 }), []);
  return (
    <group position={at} rotation={[0.2, 0.4, 1.12]}>
      <mesh geometry={body} material={metal} castShadow receiveShadow />
      <mesh geometry={bell} material={burnt} castShadow receiveShadow />
    </group>
  );
}

const DEATH = asset('characters/animations.glb');
const BODY = asset('characters/female.glb');

/** How each casualty lies, and the colour of their clothes. */
const LOOKS: Record<string, { yaw: number; jacket: string; hair: string; lost: string[]; gone: string[] }> = {
  meera: { yaw: 2.1, jacket: '#4f7fb0', hair: '#0d0b0a', lost: ['meera_lost'], gone: [] },
  // Walks out by herself once she has been helped.
  devi: { yaw: -0.6, jacket: '#a0662c', hair: '#3a2a20', lost: ['devi_lost'], gone: ['devi_saved'] },
};

/** Someone lying hurt. They move a little while they are alive, and appear when the story says so. */
export function Casualty({ engine, object, at }: { engine: DisasterEngine; object: MapObject; at: [number, number, number] }) {
  useWorldChanges(engine);
  const look = LOOKS[object.id];
  const flags = useGame((s) => s.progress.flags);
  const here = (object.visibleWhen?.flags ?? []).every((f) => flags.includes(f)) && !look.gone.some((f) => flags.includes(f));
  if (!here) return null;
  return (
    <group position={at} rotation={[0, look.yaw, 0]}>
      <Body jacket={look.jacket} hair={look.hair} still={look.lost.some((f) => flags.includes(f))} />
    </group>
  );
}

function Body({ jacket, hair, still }: { jacket: string; hair: string; still: boolean }) {
  const body = useGLTF(BODY, false, true);
  const anims = useGLTF(DEATH, false, true);
  const { root, mixer, chest, head } = useMemo(() => {
    const root = cloneSkinned(body.scene) as Object3D;
    const colour: Record<string, string> = { jacket, hair, brows: hair };
    root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const m = (o.material as MeshStandardMaterial).clone();
      if (colour[m.name]) m.color.set(colour[m.name]);
      if (m.name === 'skin') m.color.multiplyScalar(0.82);
      o.material = m;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
    });
    return { root, mixer: new AnimationMixer(root), chest: root.getObjectByName('spine_03'), head: root.getObjectByName('Head') ?? root.getObjectByName('head') };
  }, [body, anims, jacket, hair]);
  const rest = useRef<{ chest: number; head: number } | null>(null);
  // Lying down is the last moment of the falling animation.
  useEffect(() => {
    const clip = anims.animations.find((a) => a.name === 'death')!;
    mixer.clipAction(clip).play();
    mixer.setTime(clip.duration - 0.02);
    return () => {
      rest.current = null;
      mixer.stopAllAction();
    };
  }, [mixer, anims]);
  useFrame(({ clock }) => {
    if (!chest) return;
    rest.current ??= { chest: chest.rotation.x, head: head?.rotation.y ?? 0 };
    const t = clock.elapsedTime;
    // Quick, shallow breaths.
    chest.rotation.x = rest.current.chest + (still ? 0 : Math.sin(t * 5.2) * 0.022);
    if (head) head.rotation.y = rest.current.head + (still ? 0 : Math.sin(t * 0.7) * 0.09 + Math.sin(t * 1.9) * 0.03);
  });
  return <primitive object={root} />;
}
