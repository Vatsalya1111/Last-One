import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, IcosahedronGeometry, InstancedMesh, MeshStandardMaterial, Object3D, Points, ShaderMaterial, SRGBColorSpace,
  RepeatWrapping, Vector3, type Group, type Mesh,
} from 'three';

const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return v; }
`;

export const EARTH_RADIUS = 600;
/** Where KX-4 comes down: Indian Ocean. Direction from the centre of the globe in its own space. */
export const IMPACT = direction(76, -6);
export function direction(lon: number, lat: number) {
  const [a, b] = [((lon + 180) * Math.PI) / 180, (lat * Math.PI) / 180];
  // Matches the texture coordinates of three's sphere.
  return new Vector3(-Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
}

export interface EarthState {
  /** Brightness of the impact flash, and how far around the globe the blackout has spread (radians). */
  flash: number;
  blackout: number;
  sun: Vector3;
}

/** Earth from NASA day and night maps, with drifting clouds, sun glint and an atmosphere. */
export function Earth({ state, rotation }: { state: RefObject<EarthState>; rotation: RefObject<Vector3> }) {
  const root = useRef<Group>(null);
  const [day, lights] = useTexture(['day', 'lights'].map((n) => `${import.meta.env.BASE_URL}cinematic/earth_${n}.webp`));
  const { surface, air } = useMemo(() => {
    day.colorSpace = lights.colorSpace = SRGBColorSpace;
    for (const t of [day, lights]) {
      t.wrapS = RepeatWrapping;
      t.anisotropy = 8;
    }
    const uniforms = { day: { value: day }, lights: { value: lights }, sun: { value: new Vector3(1, 0, 0) }, time: { value: 0 }, flash: { value: 0 }, blackout: { value: 0 }, impact: { value: IMPACT } };
    const surface = new ShaderMaterial({
      uniforms,
      vertexShader: `varying vec2 vUv; varying vec3 vN, vW, vL;
        void main() { vUv = uv; vL = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: `uniform sampler2D day, lights; uniform vec3 sun, impact; uniform float time, flash, blackout; varying vec2 vUv; varying vec3 vN, vW, vL;
        ${NOISE}
        void main() {
          vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
          float lit = dot(n, sun);
          vec3 land = texture2D(day, vUv).rgb;
          float sea = smoothstep(0.03, 0.12, land.b - max(land.r, land.g) * 0.95);
          land = mix(land * 1.15, vec3(0.006, 0.028, 0.075), sea * 0.9);
          // Two scales of cloud, stretched along the trade winds.
          vec2 q = vUv * vec2(30.0, 17.0) + vec2(time * 0.004, 0.0);
          float c = fbm(q + 2.2 * vec2(fbm(q * 0.7 + 3.1), fbm(q * 0.7 + 9.2)));
          float front = smoothstep(0.38, 0.62, fbm(vUv * vec2(9.0, 6.0) + 4.7));
          float cloud = smoothstep(0.46, 0.78, c * (0.72 + 0.42 * front) + 0.16 * (fbm(q * 7.0) - 0.5)) * 0.94;
          float dayMix = smoothstep(-0.06, 0.3, lit);
          vec3 glint = vec3(1.0, 0.86, 0.66) * pow(max(dot(reflect(-sun, n), v), 0.0), 42.0) * sea * (1.0 - cloud) * 0.8;
          vec3 colour = (mix(land, vec3(0.86, 0.89, 0.93), cloud * 0.9) * pow(max(lit, 0.0), 0.8) * 0.92 + glint) * dayMix;
          // Sunset colour along the terminator
          colour += vec3(0.5, 0.17, 0.05) * exp(-pow((lit - 0.05) / 0.075, 2.0)) * (0.12 + cloud * 0.5);
          // City lights. The blackout spreads from the impact, district by district.
          float away = acos(clamp(dot(vL, impact), -1.0, 1.0));
          vec2 cell = floor(vUv * vec2(420.0, 210.0));
          float gone = smoothstep(0.0, 0.16, blackout - away - hash(cell) * 0.22);
          float flicker = gone > 0.0 && gone < 1.0 ? step(0.45, fract(time * 5.0 + hash(cell + 3.0) * 7.0)) : 1.0;
          vec3 raw = texture2D(lights, vUv).rgb;
          float glow = max(0.0, raw.r - 0.1 - max(0.0, raw.b - raw.r) * 1.6);
          colour += vec3(1.0, 0.68, 0.34) * pow(glow, 1.2) * 5.2 * (1.0 - dayMix) * (1.0 - gone) * flicker * (1.0 - cloud * 0.75);
          // The impact: white core, orange shock ring under the clouds
          float ring = exp(-pow((away - blackout * 0.35) / 0.012, 2.0));
          colour += (vec3(1.0, 0.82, 0.6) * exp(-away * away * 900.0) * 9.0 + vec3(1.0, 0.42, 0.14) * (exp(-away * away * 60.0) * 1.2 + ring * 0.35) * (0.5 + cloud)) * flash;
          float rim = pow(1.0 - max(dot(n, v), 0.0), 3.2);
          colour += vec3(0.2, 0.46, 1.0) * rim * (0.05 + 1.1 * smoothstep(-0.2, 0.5, lit));
          colour += vec3(0.004, 0.007, 0.014);
          gl_FragColor = vec4(colour, 1.0);
        }`,
    });
    const air = new ShaderMaterial({
      uniforms: { sun: uniforms.sun },
      transparent: true,
      depthWrite: false,
      side: BackSide,
      blending: AdditiveBlending,
      vertexShader: `varying vec3 vN, vW; void main() { vN = normalize(mat3(modelMatrix) * normal); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: `uniform vec3 sun; varying vec3 vN, vW;
        void main() { vec3 v = normalize(cameraPosition - vW); float e = max(0.0, -dot(normalize(vN), v)); float lit = smoothstep(-0.28, 0.35, dot(normalize(vN), sun));
          float edge = pow(e * 3.1, 2.6) * 0.8; vec3 c = mix(vec3(0.9, 0.36, 0.13), vec3(0.28, 0.55, 1.0), smoothstep(0.0, 0.55, lit));
          gl_FragColor = vec4(c * min(edge, 1.3) * lit, 1.0); }`,
    });
    return { surface, air };
  }, [day, lights]);
  useEffect(
    () => () => {
      surface.dispose();
      air.dispose();
    },
    [surface, air],
  );
  useFrame(({ clock }) => {
    const u = surface.uniforms;
    u.sun.value.copy(state.current.sun).normalize();
    u.time.value = clock.elapsedTime;
    u.flash.value = state.current.flash;
    u.blackout.value = state.current.blackout;
    // The impact point turns with the globe; the shader compares in the globe's own space, so nothing to do there.
    const r = rotation.current;
    root.current?.rotation.set(r.x, r.y, r.z);
  });
  return (
    <group ref={root}>
      <mesh material={surface}>
        <sphereGeometry args={[EARTH_RADIUS, 160, 110]} />
      </mesh>
      <mesh material={air}>
        <sphereGeometry args={[EARTH_RADIUS * 1.045, 120, 80]} />
      </mesh>
    </group>
  );
}

/** Stars with natural brightness: many faint, few bright, denser along a band. */
export function Stars() {
  const points = useMemo(() => {
    let s = 991;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const N = 9000;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const c = new Color();
    const tilt = new Vector3(0.3, 0.9, 0.35).normalize();
    for (let i = 0; i < N; i++) {
      const v = new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
      // Pull two thirds of them towards the galactic plane.
      if (i % 3) v.addScaledVector(tilt, -v.dot(tilt) * (0.55 + rnd() * 0.4)).normalize();
      pos.set([v.x * 4000, v.y * 4000, v.z * 4000], i * 3);
      const b = 0.1 + rnd() ** 9 * 1.6;
      c.setHSL(rnd() < 0.3 ? 0.08 : 0.6, 0.25 * rnd(), 0.8).multiplyScalar(b);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new BufferGeometry().setAttribute('position', new BufferAttribute(pos, 3)).setAttribute('color', new BufferAttribute(col, 3));
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, vertexColors: true,
      vertexShader: 'varying vec3 vC; void main() { vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = 1.4 + 2.4 * smoothstep(0.3, 1.4, max(color.r, color.b)); }',
      fragmentShader: 'varying vec3 vC; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC, smoothstep(0.5, 0.05, d)); }',
    });
    const p = new Points(g, m);
    p.frustumCulled = false;
    return p;
  }, []);
  return <primitive object={points} />;
}

function rockGeometry(detail: number, seed: number) {
  const g = new IcosahedronGeometry(1, detail);
  const p = g.getAttribute('position');
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = (f: number, o: number) => Math.sin(v.x * f + o) * Math.cos(v.y * f * 1.1 - o) * Math.sin(v.z * f * 0.9 + o * 2);
    v.multiplyScalar(1 + 0.28 * n(2.1, seed) + 0.14 * n(4.7, seed + 1) + 0.06 * n(11, seed + 2) + 0.025 * n(27, seed + 3));
    p.setXYZ(i, v.x * 1.35, v.y * 0.9, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Comet fragment KX-4: dark rock, glowing gas behind it, and a cloud of smaller pieces. */
export function Fragment({ group }: { group: RefObject<Group | null> }) {
  const tail = useRef<Mesh>(null);
  const { rock, skin, gas, crumbs } = useMemo(() => {
    const skin = new MeshStandardMaterial({ color: '#4a443d', roughness: 1, flatShading: false });
    const gas = new ShaderMaterial({
      transparent: true, depthWrite: false, side: 2, blending: AdditiveBlending, uniforms: { time: { value: 0 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform float time; varying vec2 vUv; varying vec3 vN, vV; ${NOISE}
        void main() { float along = clamp(vUv.y, 0.0, 1.0); float f = fbm(vec2(vUv.x * 14.0, along * 5.0 + time * 1.3)); float soft = pow(clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.2);
          gl_FragColor = vec4(mix(vec3(0.34, 0.5, 0.72), vec3(1.0, 0.72, 0.42), along), soft * pow(along, 2.4) * (0.25 + f * 0.75) * 0.5); }`,
    });
    const crumbs = new InstancedMesh(rockGeometry(1, 5), skin, 60);
    const o = new Object3D();
    for (let i = 0; i < 60; i++) {
      const r = (k: number) => Math.abs((Math.sin(i * 12.99 + k * 78.2) * 43758.5) % 1);
      o.position.set((r(1) - 0.5) * 16, (r(2) - 0.5) * 12, (r(3) - 0.15) * 34);
      o.rotation.set(r(4) * 6, r(5) * 6, 0);
      o.scale.setScalar(0.05 + r(6) ** 3 * 0.7);
      o.updateMatrix();
      crumbs.setMatrixAt(i, o.matrix);
    }
    return { rock: rockGeometry(40, 1.3), skin, gas, crumbs };
  }, []);
  useFrame(({ clock }) => {
    gas.uniforms.time.value = clock.elapsedTime;
  });
  return (
    <group ref={group}>
      <mesh geometry={rock} material={skin} scale={3.4} castShadow receiveShadow />
      <primitive object={crumbs} />
      {/* The tail streams behind, towards +z. */}
      {[1, 0.6].map((k) => (
        <mesh key={k} ref={k === 1 ? tail : undefined} material={gas} position={[0, 0, 36 * k]} rotation={[-Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[3.2 * k, 11 * k, 74 * k, 40, 1, true]} />
        </mesh>
      ))}
    </group>
  );
}

const SPARKS = 260;
/** Torn metal and sparks around the ship. `amount` 0 to 1. */
export function Debris({ amount }: { amount: RefObject<number> }) {
  const { mesh, seeds } = useMemo(() => {
    const mesh = new InstancedMesh(new IcosahedronGeometry(0.5, 0), new MeshStandardMaterial({ color: '#8c9090', roughness: 0.5, metalness: 0.6, flatShading: true }), SPARKS);
    mesh.frustumCulled = false;
    const seeds = Array.from({ length: SPARKS }, (_, i) => Array.from({ length: 8 }, (_, k) => Math.abs((Math.sin(i * 17.3 + k * 51.7) * 23421.6) % 1)));
    return { mesh, seeds };
  }, []);
  const o = useMemo(() => new Object3D(), []);
  const age = useRef(0);
  useFrame((_, dt) => {
    age.current = amount.current > 0 ? age.current + dt : 0;
    mesh.visible = amount.current > 0;
    if (!mesh.visible) return;
    seeds.forEach((r, i) => {
      const t = Math.max(0, age.current - r[0] * 5);
      const a = r[1] * 6.28;
      o.position.set(-4 + Math.cos(a) * (1 + t * (1 + r[2] * 4)) * 0.8 - t * 1.5, Math.sin(a) * (1 + t * (1 + r[3] * 4)) * 0.8, -7 + (r[4] - 0.5) * 14 + t * (2 + r[5] * 6));
      o.rotation.set(t * (1 + r[6] * 5), t * r[7] * 4, 0);
      const s = 0.06 + r[6] ** 3 * 0.75;
      o.scale.set(t > 0 ? s * 1.6 : 0, t > 0 ? s * 0.25 : 0, t > 0 ? s : 0);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <primitive object={mesh} />;
}

/** Glowing air around the ship during re-entry. `heat` 0 to 1. The ship flies towards -z. */
export function Plasma({ heat }: { heat: RefObject<number> }) {
  const root = useRef<Group>(null);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true, depthWrite: false, side: 2, blending: AdditiveBlending, uniforms: { time: { value: 0 }, heat: { value: 0 } },
        vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
        fragmentShader: `uniform float time, heat; varying vec2 vUv; varying vec3 vN, vV; ${NOISE}
          void main() { float back = clamp(1.0 - vUv.y, 0.0, 1.0); float n = fbm(vec2(vUv.x * 26.0, back * 4.0 - time * 5.5)); float streak = fbm(vec2(vUv.x * 90.0, back * 1.5 - time * 9.0));
            float rim = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 1.6); float a = (0.25 + rim) * smoothstep(0.28, 0.85, n + streak * 0.5) * exp(-back * 2.1) * smoothstep(0.0, 0.1, back) * smoothstep(1.0, 0.55, back) * heat;
            gl_FragColor = vec4(mix(vec3(1.0, 0.28, 0.06), vec3(1.0, 0.82, 0.55), exp(-back * 5.0) * 0.8 + streak * 0.3) * 2.1, a); }`,
      }),
    [],
  );
  useFrame(({ clock }) => {
    material.uniforms.time.value = clock.elapsedTime;
    material.uniforms.heat.value = heat.current;
    if (root.current) root.current.visible = heat.current > 0.01;
  });
  return (
    <group ref={root}>
      {[[7, 13, 70], [4.6, 8.5, 60], [11, 19, 84]].map(([a, b, l]) => (
        <mesh key={a} material={material} position={[0, 0, -32 + l / 2]} rotation={[-Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[a, b, l, 64, 1, true]} />
        </mesh>
      ))}
    </group>
  );
}
