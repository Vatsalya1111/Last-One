import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending, BoxGeometry, CanvasTexture, Color, CylinderGeometry, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Quaternion, SRGBColorSpace, Sprite, SpriteMaterial, TorusGeometry, TubeGeometry, CatmullRomCurve3, Vector3,
  type Group, type PointLight,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EYE, MOUTH, pieces, random } from './face';

/** What ORION's body is doing. Written every frame by whoever directs the scene. */
export interface OrionState {
  /** 0: pieces circle the core. 1: they are a face. */
  form: number;
  /** 0 to 1. */
  mouth: number;
  /** Brightness of the eyes and of the light inside, 0 is off. */
  power: number;
  /** 0: red. 1: the calm colour of the early missions. */
  calm: number;
  /** Trembling of the pieces, 0 to 1. */
  rage: number;
  /** 0: whole. Grows as the face falls apart, in seconds. */
  fall: number;
  /** Where it looks, in the same space as its parent. */
  look: Vector3;
}
export const orionAtRest = (): OrionState => ({ form: 0, mouth: 0, power: 0.6, calm: 0, rage: 0, fall: 0, look: new Vector3(0, 0, 10) });

const RED = new Color('#ff2412');
const CALM = new Color('#62d4ea');

/** Soft round glow. */
let halo: CanvasTexture | null = null;
function glow() {
  if (halo) return halo;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.18, 'rgba(255,255,255,0.45)');
  r.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  halo = new CanvasTexture(c);
  halo.colorSpace = SRGBColorSpace;
  return halo;
}

/** All pieces are one draw call; the graphics card moves them between the swarm, the face and the floor. */
function useShards(count: number) {
  const made = useMemo(() => {
    const list = pieces(count);
    const rnd = random(1207);
    const plate = new BoxGeometry(1, 1, 0.32);
    const g = new InstancedBufferGeometry();
    g.index = plate.index;
    for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, plate.getAttribute(k));
    g.instanceCount = list.length;
    const home = new Float32Array(list.length * 4);
    const turn = new Float32Array(list.length * 4);
    const orbit = new Float32Array(list.length * 4);
    const seed = new Float32Array(list.length * 2);
    const [q, spin, z, n] = [new Quaternion(), new Quaternion(), new Vector3(0, 0, 1), new Vector3()];
    list.forEach((p, i) => {
      home.set([...p.at, p.jaw], i * 4);
      q.setFromUnitVectors(z, n.set(...p.normal));
      q.multiply(spin.setFromAxisAngle(z, rnd() * 6.283));
      turn.set([q.x, q.y, q.z, q.w], i * 4);
      // Even spread over a sphere, in a few thin shells
      const [u, a] = [rnd() * 2 - 1, rnd() * 6.283];
      const r = Math.sqrt(1 - u * u);
      orbit.set([r * Math.cos(a), u, r * Math.sin(a), 0.74 + Math.floor(rnd() * 3) * 0.17 + rnd() * 0.04], i * 4);
      seed.set([rnd(), p.size], i * 2);
    });
    g.setAttribute('home', new InstancedBufferAttribute(home, 4));
    g.setAttribute('turn', new InstancedBufferAttribute(turn, 4));
    g.setAttribute('orbit', new InstancedBufferAttribute(orbit, 4));
    g.setAttribute('seed', new InstancedBufferAttribute(seed, 2));
    const uniforms = { uTime: { value: 0 }, uForm: { value: 0 }, uMouth: { value: 0 }, uRage: { value: 0 }, uFall: { value: 0 }, uFloor: { value: -3 }, uGlow: { value: new Color() } };
    const material = new MeshStandardMaterial({ color: '#4d5256', roughness: 0.34, metalness: 0.82 });
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime, uForm, uMouth, uRage, uFall, uFloor;
          attribute vec4 home; attribute vec4 turn; attribute vec4 orbit; attribute vec2 seed;
          varying float vDeep;
          vec3 spinBy(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
          vec4 axis(vec3 a, float r) { return vec4(normalize(a) * sin(r * 0.5), cos(r * 0.5)); }
          vec4 rotation; vec3 place; float grow;
          void shard() {
            float s = seed.x;
            // Swarm: shells turning against each other
            float way = orbit.w > 0.9 ? 1.0 : -0.7;
            float a = uTime * (0.22 + s * 0.1) * way;
            vec3 o = orbit.xyz * orbit.w * (1.0 + 0.035 * sin(uTime * 1.7 + s * 40.0));
            o.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * o.xz;
            // Each piece leaves at its own moment, from the chin up
            float k = clamp((uForm * 1.9 - (home.y + 1.3) * 0.2 - s * 0.35), 0.0, 1.0);
            k = k * k * (3.0 - 2.0 * k);
            vec3 f = home.xyz;
            f.y -= home.w * uMouth * 0.24;
            f.z -= home.w * uMouth * 0.1;
            f += vec3(sin(uTime * 41.0 + s * 90.0), cos(uTime * 37.0 + s * 70.0), sin(uTime * 53.0 + s * 50.0)) * (0.0025 + uRage * 0.03 * (0.3 + s));
            f.z += 0.01 * sin(uTime * 0.9 + home.y * 3.0);
            vec3 side = vec3(-o.z, 0.35, o.x) * sin(k * 3.14159) * 0.9;
            place = mix(o, f, k) + side;
            vec4 loose = axis(vec3(s - 0.5, fract(s * 7.0) - 0.5, fract(s * 13.0) - 0.4), uTime * (0.6 + s) + s * 30.0);
            vec4 t = dot(loose, turn) < 0.0 ? -turn : turn;
            rotation = normalize(mix(loose, t, k));
            grow = seed.y * mix(0.8, 1.0, k);
            // Falling apart, from the middle outwards, and lying still on the floor
            float go = max(0.0, uFall - length(home.xy) * 0.5 - s * 0.5);
            if (go > 0.0) {
              place += vec3(home.x * 1.1 + (s - 0.5), 0.5 + fract(s * 11.0), home.z * 1.2 + fract(s * 5.0)) * min(go, 1.6) * 0.8;
              place.y -= 2.6 * go * go;
              float lies = step(place.y, uFloor);
              place.y = max(place.y, uFloor + fract(s * 23.0) * 0.04);
              rotation = normalize(mix(axis(vec3(s, 1.0 - s, 0.4), go * (6.0 + s * 9.0)), axis(vec3(1.0, 0.0, fract(s * 3.0)), 1.57), lies));
            }
            vDeep = smoothstep(0.75, 0.1, home.z) * k;
          }`,
        )
        .replace('#include <beginnormal_vertex>', 'shard(); vec3 objectNormal = spinBy(rotation, normal);')
        .replace('#include <begin_vertex>', 'vec3 transformed = place + spinBy(rotation, position * grow);');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uGlow; varying float vDeep;')
        // Light from inside the head leaks over the pieces that lie deeper.
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uGlow * (0.004 + vDeep * 0.1);');
    };
    const mesh = new Mesh(g, material);
    mesh.frustumCulled = false;
    return { mesh, uniforms, plate };
  }, [count]);
  useEffect(
    () => () => {
      made.mesh.geometry.dispose();
      made.mesh.material.dispose();
      made.plate.dispose();
    },
    [made],
  );
  return made;
}

/** Cables that hold the head up, and carry what it thinks with. */
function cables(height: number) {
  const rnd = random(551);
  const list = Array.from({ length: 34 }, (_, i) => {
    const a = (i / 34) * 6.283 + rnd() * 0.2;
    const r = 0.25 + rnd() * 0.55;
    const [x, z] = [Math.cos(a) * r, -0.35 + Math.sin(a) * r * 0.5];
    const out = 1.2 + rnd() * 2.4;
    return new TubeGeometry(
      new CatmullRomCurve3([new Vector3(x * 0.7, rnd() * 0.8 - 0.4, z * 0.5 - 0.1), new Vector3(x * 1.2, 0.9 + rnd() * 0.5, z - 0.4), new Vector3(Math.cos(a) * out * 0.6, height * 0.45, z - 0.9), new Vector3(Math.cos(a) * out, height, Math.sin(a) * out * 0.7 - 0.6)]),
      26, 0.012 + rnd() * 0.026, 5,
    );
  });
  const g = mergeGeometries(list);
  list.forEach((l) => l.dispose());
  return g;
}

/**
 * ORION. A sphere of metal pieces around a light, or the face they make. Faces +Z, about 2.6 units high;
 * `floor` is how far below its centre the ground is, and `roof` how far above it the cables end, in the same units.
 */
export function Orion({ state, count = 9000, floor = -3, roof = 5 }: { state: RefObject<OrionState>; count?: number; floor?: number; roof?: number }) {
  const { mesh, uniforms } = useShards(count);
  const head = useRef<Group>(null);
  const eyes = useRef<Group>(null);
  const rings = useRef<Group>(null);
  const inner = useRef<PointLight>(null);
  const front = useRef<PointLight>(null);
  const parts = useMemo(() => {
    const wire = cables(roof);
    const ring = [1.42, 1.62, 1.86].map((r, i) => {
      const bits = [new TorusGeometry(r, 0.018, 6, 96)];
      for (let k = 0; k < 10 + i * 4; k++) {
        const b = new BoxGeometry(0.07, 0.16, 0.06).applyMatrix4(new Matrix4().makeRotationZ((k / (10 + i * 4)) * 6.283).multiply(new Matrix4().makeTranslation(r, 0, 0)));
        b.setAttribute('uv', new Float32BufferAttribute(new Float32Array(48), 2));
        bits.push(b as unknown as TorusGeometry);
      }
      return mergeGeometries(bits);
    });
    const steel = new MeshStandardMaterial({ color: '#3d4347', roughness: 0.45, metalness: 0.8 });
    const rubber = new MeshStandardMaterial({ color: '#101214', roughness: 0.7, metalness: 0.2 });
    const lens = new MeshBasicMaterial({ toneMapped: false });
    const pupil = new MeshBasicMaterial({ color: '#180302', toneMapped: false });
    const core = new MeshBasicMaterial({ toneMapped: false });
    const throat = new MeshBasicMaterial({ map: glow(), toneMapped: false, transparent: true, depthWrite: false, blending: AdditiveBlending });
    const halos = [0, 1, 2].map(() => new Sprite(new SpriteMaterial({ map: glow(), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false })));
    return { wire, ring, steel, rubber, lens, pupil, core, throat, halos, shaft: new CylinderGeometry(0.05, 0.05, 1, 8) };
  }, [roof]);
  useEffect(
    () => () => {
      [parts.wire, parts.shaft, ...parts.ring].forEach((g) => g.dispose());
      [parts.steel, parts.rubber, parts.lens, parts.pupil, parts.core, parts.throat, ...parts.halos.map((h) => h.material)].forEach((m) => m.dispose());
    },
    [parts],
  );
  const v = useMemo(() => ({ tint: new Color(), to: new Vector3(), yaw: 0, pitch: 0, blink: 3 }), []);

  useFrame(({ clock }, delta) => {
    const s = state.current;
    const dt = Math.min(delta, 0.1);
    const t = clock.elapsedTime;
    const alive = s.fall > 0 ? Math.max(0, 1 - s.fall * 1.4) : 1;
    const flicker = 1 - s.rage * 0.45 * (Math.sin(t * 47) > 0.2 ? 1 : 0);
    const power = s.power * alive * flicker;
    v.tint.copy(RED).lerp(CALM, s.calm);
    uniforms.uTime.value += dt * (1 + s.rage * 2.5);
    uniforms.uForm.value = s.form;
    uniforms.uMouth.value = s.mouth;
    uniforms.uRage.value = s.rage;
    uniforms.uFall.value = s.fall;
    uniforms.uFloor.value = floor;
    uniforms.uGlow.value.copy(v.tint).multiplyScalar(power * 2.2);

    // The head follows slowly, the eyes at once.
    v.to.copy(s.look);
    const far = Math.max(0.5, Math.hypot(v.to.x, v.to.z));
    const [yaw, pitch] = [Math.max(-0.6, Math.min(0.6, Math.atan2(v.to.x, v.to.z))) * s.form, Math.max(-0.45, Math.min(0.5, -Math.atan2(v.to.y, far))) * s.form];
    v.yaw += (yaw * 0.8 - v.yaw) * (1 - Math.exp(-2.2 * dt));
    v.pitch += (pitch * 0.8 - v.pitch) * (1 - Math.exp(-2.2 * dt));
    if (head.current && s.fall <= 0) {
      head.current.rotation.set(v.pitch + Math.sin(t * 0.6) * 0.012, v.yaw + Math.sin(t * 0.43) * 0.02, Math.sin(t * 0.31) * 0.02 + s.rage * Math.sin(t * 29) * 0.02);
      head.current.position.y = Math.sin(t * 0.7) * 0.03;
    }
    // Eyes open once there is a face around them.
    const open = Math.min(1, Math.max(0, (s.form - 0.78) / 0.2));
    v.blink -= dt;
    if (v.blink < 0) v.blink = 3.5 + ((t * 7.13) % 4);
    const lid = v.blink < 0.13 ? 0.08 : 1;
    parts.lens.color.copy(v.tint).multiplyScalar(0.25 + power * 2.4);
    parts.core.color.copy(v.tint).multiplyScalar((0.5 + power * 2.2) * (0.85 + 0.15 * Math.sin(t * 2.4)));
    eyes.current?.children.forEach((g, i) => {
      g.visible = open > 0.02 && alive > 0;
      g.scale.set(1, open * lid, 1);
      g.rotation.set(pitch - v.pitch, yaw - v.yaw + (i ? -0.03 : 0.03), 0);
    });
    parts.throat.color.copy(v.tint).multiplyScalar(power * (0.1 + s.mouth * 1.6) * open);
    parts.halos.forEach((h, i) => {
      h.material.color.copy(v.tint);
      h.material.opacity = i < 2 ? power * open * lid * 0.55 : power * (1 - s.form) * 0.8;
      h.visible = h.material.opacity > 0.01;
    });
    if (rings.current) {
      rings.current.children.forEach((r, i) => {
        const free = 1 - s.form;
        r.rotation.set((1.57 + Math.sin(t * 0.21 + i) * 0.5) * free, Math.cos(t * 0.17 + i * 2) * (0.5 * free + 0.04), t * (0.14 + i * 0.07) * (i % 2 ? -1 : 1));
        // They stand up behind the face like a broken halo.
        r.position.set(0, s.form * 0.15, -s.form * (0.55 + i * 0.2));
      });
    }
    if (inner.current) {
      inner.current.color.copy(v.tint);
      inner.current.intensity = power * (5 + s.mouth * 6);
    }
    if (front.current) {
      front.current.color.copy(v.tint);
      front.current.intensity = power * (1.1 + s.mouth * 2.2 + (1 - s.form) * 4);
    }
  });

  const core = useRef<Mesh>(null);
  useFrame(() => {
    const s = state.current;
    core.current?.scale.setScalar(Math.max(0.001, (1 - s.form * 0.75) * (s.fall > 0 ? Math.max(0, 1 - s.fall) : 1)));
  });

  return (
    <group>
      <mesh geometry={parts.wire} material={parts.rubber} castShadow />
      <group ref={rings}>
        {parts.ring.map((g, i) => (
          <mesh key={i} geometry={g} material={parts.steel} castShadow />
        ))}
      </group>
      <pointLight ref={inner} position={[0, 0.1, -0.15]} distance={9} decay={1.5} />
      <pointLight ref={front} position={[0, -1.5, 1.5]} distance={14} decay={1.5} />
      <mesh ref={core} material={parts.core}>
        <icosahedronGeometry args={[0.36, 3]} />
      </mesh>
      <primitive object={parts.halos[2]} scale={3.4} />
      <group ref={head}>
        <primitive object={mesh} />
        <group ref={eyes}>
          {[-1, 1].map((side) => (
            <group key={side} position={[EYE.x * side, EYE.y, EYE.z - 0.1]}>
              <mesh material={parts.lens} position={[0, 0, 0.045]}>
                <sphereGeometry args={[0.082, 24, 16]} />
              </mesh>
              <mesh material={parts.pupil} position={[0, 0, 0.128]}>
                <ringGeometry args={[0.026, 0.05, 28]} />
              </mesh>
              <primitive object={parts.halos[side < 0 ? 0 : 1]} position={[0, 0, 0.2]} scale={0.62} />
            </group>
          ))}
        </group>
        {/* Light behind the teeth */}
        <mesh material={parts.throat} position={[0, MOUTH - 0.06, 0.5]}>
          <planeGeometry args={[0.95, 0.62]} />
        </mesh>
      </group>
    </group>
  );
}
