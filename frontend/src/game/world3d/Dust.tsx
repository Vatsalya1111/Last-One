import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial } from 'three';
import { useWorld } from './state';

const COUNT = 320;
const born = new Float32Array(COUNT).fill(-100);
const pos = new Float32Array(COUNT * 3);
const vel = new Float32Array(COUNT * 3);
const size = new Float32Array(COUNT);
const clock = { t: 0, next: 0, dirty: false };

/** A cloud of dust at a place in metres: `n` grains of about `radius` metres. */
export function puff(x: number, y: number, z: number, n = 12, radius = 0.8, spread = 1.4) {
  for (let i = 0; i < n; i++) {
    const k = clock.next;
    clock.next = (k + 1) % COUNT;
    const a = Math.random() * 6.28;
    const v = spread * (0.3 + Math.random() * 0.7);
    born[k] = clock.t + Math.random() * 0.08;
    pos.set([x + Math.cos(a) * 0.15, y + Math.random() * 0.2, z + Math.sin(a) * 0.15], k * 3);
    vel.set([Math.cos(a) * v, 0.25 + Math.random() * 0.7, Math.sin(a) * v], k * 3);
    size[k] = radius * (0.6 + Math.random() * 0.8);
  }
  clock.dirty = true;
}

/** Soft grains that spread and fade. The vertex shader moves them; only new grains touch the buffers. */
export function Dust({ color }: { color: string }) {
  const { points, material } = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('vel', new BufferAttribute(vel, 3));
    g.setAttribute('born', new BufferAttribute(born, 1));
    g.setAttribute('size', new BufferAttribute(size, 1));
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 }, color: { value: new Color(color) }, scale: { value: 500 } },
      vertexShader: `
        uniform float time; uniform float scale; attribute vec3 vel; attribute float born; attribute float size; varying float a;
        void main() {
          float age = time - born;
          float life = 2.4;
          vec3 p = position + vel * (1.0 - exp(-2.2 * age)) / 2.2 - vec3(0.0, 0.12 * age, 0.0);
          vec4 v = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * v;
          bool on = age > 0.0 && age < life;
          a = on ? smoothstep(0.0, 0.12, age) * pow(1.0 - age / life, 1.6) * smoothstep(0.4, 1.6, -v.z) : 0.0;
          gl_PointSize = on ? min(420.0, scale * size * (0.6 + age * 0.9) / max(0.1, -v.z)) : 0.0;
        }`,
      fragmentShader: `uniform vec3 color; varying float a;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(color, a * 0.42 * smoothstep(1.0, 0.1, d));
          #include <colorspace_fragment>
        }`,
    });
    const points = new Points(g, material);
    points.frustumCulled = false;
    return { points, material };
  }, [color]);
  useEffect(
    () => () => {
      points.geometry.dispose();
      material.dispose();
    },
    [points, material],
  );
  useFrame(({ gl }, dt) => {
    if (!useWorld.getState().paused) clock.t += Math.min(dt, 0.1);
    material.uniforms.time.value = clock.t;
    material.uniforms.scale.value = gl.domElement.height * 0.9;
    if (!clock.dirty) return;
    clock.dirty = false;
    for (const k of ['position', 'vel', 'born', 'size']) points.geometry.getAttribute(k).needsUpdate = true;
  });
  return <primitive object={points} />;
}
