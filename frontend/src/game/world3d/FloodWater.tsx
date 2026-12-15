import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BoxGeometry, CylinderGeometry, DataTexture, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, RGBAFormat,
  RepeatWrapping, Vector2,
} from 'three';

/** Seamless ripples as a normal map: sums of whole waves, so the edges match. */
export function rippleTexture() {
  const N = 128;
  const waves = Array.from({ length: 26 }, (_, i) => {
    const a = i * 2.4;
    const f = 1 + (i % 9);
    return [Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), i * 1.7, 1 / (1 + f * 0.55)];
  });
  const data = new Uint8Array(N * N * 4);
  const pack = (v: number) => 128 + Math.max(-127, Math.min(127, v * 9));
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let dx = 0;
      let dy = 0;
      for (const [fx, fy, p, amp] of waves) {
        const c = Math.cos(((fx * x + fy * y) / N) * Math.PI * 2 + p) * amp;
        dx += c * fx;
        dy += c * fy;
      }
      data.set([pack(dx), pack(dy), 255, 255], (y * N + x) * 4);
    }
  const t = new DataTexture(data, N, N, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

interface Props {
  /** Height of the surface in metres, read every frame. */
  level: () => number;
  /** Ground height is (shore - z) * slope; used for shallow edges and foam. */
  shore: number;
  slope: number;
  width: number;
  frozen: () => boolean;
}

/** Muddy flood water. It thins out and foams at the shoreline, which is worked out from the slope of the town. */
export function FloodWater({ level, shore, slope, width, frozen }: Props) {
  const ref = useRef<Mesh>(null);
  const { geometry, material, uniforms } = useMemo(() => {
    const uniforms = { uTime: { value: 0 }, uLevel: { value: -1 }, uRipple: { value: rippleTexture() }, uShore: { value: new Vector2(shore, slope) } };
    const material = new MeshStandardMaterial({ color: '#6a5c41', roughness: 0.22, transparent: true });
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWater;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvWater = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWater; uniform float uTime; uniform float uLevel; uniform sampler2D uRipple; uniform vec2 uShore;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec2 rip = texture2D(uRipple, vWater.xz * 0.11 + vec2(uTime * 0.05, uTime * 0.012)).xy + texture2D(uRipple, vWater.xz * 0.047 + vec2(uTime * 0.026, -uTime * 0.009)).xy - 1.0;
          // Long swells stay visible far away, where the small ripples blur out.
          vec2 swell = texture2D(uRipple, vWater.xz * vec2(0.009, 0.021) + vec2(uTime * 0.008, uTime * 0.002)).xy + texture2D(uRipple, vWater.zx * vec2(0.034, 0.013) + vec2(-uTime * 0.004, uTime * 0.011)).xy - 1.0;
          float depth = uLevel - (uShore.x - vWater.z) * uShore.y;
          // Raindrops: one spreading ring per 20 cm cell, each on its own clock. Only near the camera.
          vec2 cell = vWater.xz * 5.0;
          vec2 id = floor(cell);
          float seed = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.55);
          float age = fract(uTime * 1.3 + seed);
          float ringAt = length(fract(cell) - 0.3 - 0.4 * vec2(seed, fract(seed * 7.3)));
          float rings = step(0.45, fract(seed * 31.7)) * smoothstep(0.08, 0.0, abs(ringAt - age * 0.28)) * (1.0 - age) * smoothstep(11.0, 3.0, distance(vWater, cameraPosition)) * 0.28;
          float foam = smoothstep(0.13, 0.02, depth + rip.x * 0.06) * smoothstep(-0.03, 0.02, depth);
          float streak = smoothstep(0.42, 0.75, texture2D(uRipple, vec2(vWater.x * 0.022 - uTime * 0.02, vWater.z * 0.2)).x + rip.y * 0.25) * 0.16;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.46, 0.37), clamp(foam * 0.75 + streak + rings, 0.0, 1.0));
          diffuseColor.rgb *= 0.78 + 0.4 * smoothstep(-0.5, 0.5, swell.x + rip.y * 0.8);
          diffuseColor.a = clamp(smoothstep(0.0, 0.3, depth) * 0.36 + 0.6 + foam * 0.2, 0.0, 0.97);`,
        )
        // Silt hides most of the sky's reflection; troughs are darker than crests.
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular *= 0.14 + 0.36 * smoothstep(-0.55, 0.65, swell.x + swell.y * 0.6 + rip.x * 0.7);')
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(rip.x * 0.55 + swell.x * 0.3, 1.0, rip.y * 0.55 + swell.y * 0.3)), 0.0)).xyz);');
    };
    return { geometry: new PlaneGeometry(width + 120, 190).rotateX(-Math.PI / 2), material, uniforms };
  }, [shore, slope, width]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
      uniforms.uRipple.value.dispose();
    },
    [geometry, material, uniforms],
  );
  useFrame((_, dt) => {
    const m = ref.current;
    if (!m) return;
    if (!frozen()) uniforms.uTime.value += Math.min(dt, 0.1);
    uniforms.uLevel.value = level();
    m.position.y = level();
  });
  return <mesh ref={ref} geometry={geometry} material={material} position={[width / 2, -1, 100]} receiveShadow />;
}

const COUNT = 46;

/** Planks, boxes and drums carried along by the current. Only drawn where the water is deep enough to float them. */
export function FloatingDebris({ level, shore, slope, width, frozen }: Props) {
  const { meshes, items } = useMemo(() => {
    const mat = (color: string) => new MeshStandardMaterial({ color, roughness: 0.85 });
    const meshes = [
      new InstancedMesh(new BoxGeometry(1.5, 0.06, 0.2), mat('#6a5740'), COUNT),
      new InstancedMesh(new BoxGeometry(0.5, 0.34, 0.4), mat('#7c6a4a'), COUNT),
      new InstancedMesh(new CylinderGeometry(0.2, 0.2, 0.6, 10).rotateZ(Math.PI / 2), mat('#3e5561'), COUNT),
    ];
    for (const m of meshes) {
      m.frustumCulled = false;
      m.castShadow = true;
    }
    const items = Array.from({ length: COUNT * 3 }, (_, i) => {
      const r = (k: number) => Math.abs((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1);
      return { x: r(1) * width, z: shore - 28 * r(2) ** 1.4 + 9 * r(3), speed: 0.5 + r(4) * 0.7, yaw: r(5) * 6.28, spin: (r(6) - 0.5) * 0.25, phase: r(7) * 6.28 };
    });
    return { meshes, items };
  }, [shore, width]);
  const o = useMemo(() => new Object3D(), []);
  const time = useRef(0);
  useFrame((_, dt) => {
    if (time.current > 0 && frozen()) return;
    time.current += Math.min(dt, 0.1);
    const t = time.current;
    const y = level();
    items.forEach((it, i) => {
      const z = it.z + Math.sin(t * 0.13 + it.phase) * 1.2;
      const depth = y - (shore - z) * slope;
      o.position.set((it.x + t * it.speed) % width, y + Math.sin(t * 1.7 + it.phase) * 0.035, z);
      o.rotation.set(Math.sin(t * 1.3 + it.phase) * 0.08, it.yaw + t * it.spin, Math.cos(t * 1.1 + it.phase) * 0.07);
      o.scale.setScalar(Math.min(1, Math.max(0, (depth - 0.15) * 6)));
      o.updateMatrix();
      meshes[i % 3].setMatrixAt(Math.floor(i / 3), o.matrix);
    });
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
  });
  return meshes.map((m, i) => <primitive key={i} object={m} />);
}
