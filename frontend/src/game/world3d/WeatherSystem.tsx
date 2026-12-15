import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, LineSegments, ShaderMaterial, Vector3 } from 'three';
import { useWorld } from './state';

const AREA = new Vector3(26, 14, 26);

/** Rain streaks that wrap around the camera; all movement happens in the vertex shader. */
export function WeatherSystem({ drops, dry }: { drops: number; /** No rain while this holds. */ dry?: () => boolean }) {
  const ref = useRef<LineSegments>(null);
  const { geometry, material } = useMemo(() => {
    const seed = new Float32Array(drops * 6);
    const end = new Float32Array(drops * 2);
    for (let i = 0; i < drops; i++) {
      const p = [Math.random(), Math.random(), Math.random()];
      seed.set(p, i * 6);
      seed.set(p, i * 6 + 3);
      end[i * 2 + 1] = 1;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(seed, 3));
    geometry.setAttribute('end', new BufferAttribute(end, 1));
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 }, eye: { value: new Vector3() }, area: { value: AREA } },
      vertexShader: `
        uniform float time; uniform vec3 eye; uniform vec3 area;
        attribute float end; varying float a;
        void main() {
          vec3 fall = vec3(1.1, -15.0 - 5.0 * fract(position.x * 37.0), 0.5);
          vec3 p = position * area + fall * time;
          p = mod(p - eye + area * 0.5, area) - area * 0.5 + eye;
          a = (1.0 - end) * smoothstep(0.7, 2.5, distance(p, eye)) * (1.0 - smoothstep(8.0, 13.0, distance(p.xz, eye.xz)));
          p -= normalize(fall) * end * 0.42;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'varying float a; void main() { gl_FragColor = vec4(0.75, 0.82, 0.85, a * 0.34); }',
    });
    return { geometry, material };
  }, [drops]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  useFrame(({ camera }, dt) => {
    if (ref.current) ref.current.visible = !dry?.();
    if (!useWorld.getState().paused) material.uniforms.time.value += Math.min(dt, 0.1);
    material.uniforms.eye.value.copy(camera.position);
  });
  return <lineSegments ref={ref} geometry={geometry} material={material} frustumCulled={false} />;
}
