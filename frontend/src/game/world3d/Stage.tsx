import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame, useStore, useThree } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { ACESFilmicToneMapping, PCFShadowMap } from 'three';
import type { Graphics } from '../../store/settingsStore';
import { QUALITY, adapt, type Adaptive, type Quality } from './quality';
import { input, player, useWorld, view } from './state';
import { ThirdPersonCamera } from './ThirdPersonCamera';

/** Measures the frame rate and lowers or raises the resolution to keep the game smooth. */
function AdaptiveQuality({ max, min, setDpr }: { max: number; min: number; setDpr: (v: number) => void }) {
  const m = useRef({ frames: 0, since: 0, warmup: 4, state: { dpr: max, calm: 0, before: 0, drops: 0, capped: false } as Adaptive });
  useFrame(() => {
    const s = m.current;
    const now = performance.now();
    if (!s.since) s.since = now;
    s.frames++;
    const span = now - s.since;
    if (span < 1000) return;
    const fps = Math.round((s.frames * 1000) / span);
    s.frames = 0;
    s.since = now;
    // A long gap means the tab was hidden or still loading, not that the GPU is slow.
    if (span > 2000) return;
    // The first seconds include shader compilation and texture uploads.
    if (s.warmup > 0) s.warmup--;
    else {
      s.state = adapt(s.state, fps, max, min);
      setDpr(s.state.dpr);
    }
    useWorld.getState().set({ fps, dpr: s.state.dpr / window.devicePixelRatio });
  });
  return null;
}

/** Changing the resolution or size clears the canvas. Drawing again at once avoids a black frame. */
function NoBlink() {
  const store = useStore();
  useEffect(
    () =>
      store.subscribe((s, before) => {
        if (s.viewport.dpr !== before.viewport.dpr || s.size !== before.size) s.gl.render(s.scene, s.camera);
      }),
    [store],
  );
  return null;
}

/** Mounted inside the Suspense boundary, so it runs once everything has loaded. */
function Ready() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    useWorld.getState().set({ ready: true });
    // Dev-only hook for automated checks; stripped from production builds.
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__world3d = { player, view, input, gl, scene, camera, useWorld };
  }, [gl, scene, camera]);
  return null;
}

/** Canvas, physics, camera and adaptive quality around a 3D world. */
export function Stage({ graphics, paused, water, children }: { graphics: Graphics; paused: boolean; water?: (x: number, z: number) => number; children: (q: Quality) => ReactNode }) {
  const quality = QUALITY[graphics];
  const ready = useWorld((s) => s.ready);
  const [maxDpr] = useState(() => Math.min(quality.dpr, window.devicePixelRatio));
  const [dpr, setDpr] = useState(maxDpr);
  const [lost, setLost] = useState(false);
  if (lost) throw new Error('WebGL context lost');
  useEffect(() => {
    player.frozen = paused;
  }, [paused]);
  return (
    <Canvas
      shadows={quality.shadow ? { type: PCFShadowMap } : false}
      dpr={dpr}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', () => setLost(true))}
      camera={{ fov: 58, near: 0.08, far: 320 }}
      gl={{ antialias: quality.antialias, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.92 }}
    >
      <Suspense fallback={null}>
        {/* Physics runs first in the frame (negative priority) so the camera and model read fresh positions. */}
        <Physics gravity={[0, -9.81, 0]} timeStep={1 / 60} paused={paused || !ready} updatePriority={-50}>
          {children(quality)}
          <ThirdPersonCamera water={water} />
        </Physics>
        <AdaptiveQuality max={maxDpr} min={Math.min(quality.minDpr, maxDpr)} setDpr={setDpr} />
        <NoBlink />
        <Ready />
      </Suspense>
    </Canvas>
  );
}
