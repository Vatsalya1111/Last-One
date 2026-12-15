import { Suspense, useEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ACESFilmicToneMapping, HalfFloatType, PCFShadowMap, Vector2, Vector3, WebGLRenderTarget, type DirectionalLight, type Group, type HemisphereLight, type PerspectiveCamera, type PointLight } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { Graphics } from '../store/settingsStore';
import { shotAt, type ShotId } from './script';
import { Ship, type ShipState } from './Ship';
import { Debris, Earth, Fragment, Plasma, Stars, direction, type EarthState } from './Space';

const PRESET = { low: { dpr: 0.75, bloom: false, shadow: 0, samples: 0 }, medium: { dpr: 1, bloom: true, shadow: 1024, samples: 2 }, high: { dpr: 1.5, bloom: true, shadow: 2048, samples: 4 } } as const;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Point on a smooth path through the given points. */
function path(points: [number, number, number][], k: number, out: Vector3) {
  const n = points.length - 1;
  const x = clamp(k) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const t = x - i;
  const p = (j: number) => points[Math.min(n, Math.max(0, j))];
  const c = (a: number) => {
    const [p0, p1, p2, p3] = [p(i - 1)[a], p(i)[a], p(i + 1)[a], p(i + 2)[a]];
    return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  };
  return out.set(c(0), c(1), c(2));
}

/** Turns the globe so that a place faces a direction in the scene. */
function face(lon: number, lat: number, towards: Vector3) {
  const d = direction(lon, lat);
  const yaw = Math.atan2(towards.x, towards.z) - Math.atan2(d.x, d.z);
  const pitch = Math.asin(d.y) - Math.asin(towards.y);
  return { yaw, pitch };
}

/** Moves the camera, the ship and the light for every moment of the script, and draws the picture. */
function Director({ time, graphics, onSlow }: { time: RefObject<number>; graphics: Graphics; onSlow: () => void }) {
  const ship = useRef<Group>(null);
  const earth = useRef<Group>(null);
  const rock = useRef<Group>(null);
  const sun = useRef<DirectionalLight>(null);
  const bounce = useRef<HemisphereLight>(null);
  const red = useRef<PointLight>(null);
  const shipState = useRef<ShipState>({ emergency: 0, thrust: 0, torn: 0 });
  const earthState = useRef<EarthState>({ flash: 0, blackout: 0, sun: new Vector3(1, 0, 0) });
  const spin = useRef(new Vector3());
  const debris = useRef(0);
  const heat = useRef(0);
  const v = useMemo(() => ({ look: new Vector3(), dir: new Vector3() }), []);
  const { gl, scene, camera, size } = useThree();
  const dpr = useThree((s) => s.viewport.dpr);
  const q = PRESET[graphics];

  const composer = useMemo(() => {
    if (!q.bloom) return null;
    const c = new EffectComposer(gl, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: q.samples }));
    c.addPass(new RenderPass(scene, camera));
    c.addPass(new UnrealBloomPass(new Vector2(256, 256), 0.5, 0.65, 0.9));
    c.addPass(new OutputPass());
    return c;
  }, [gl, scene, camera, q]);
  useEffect(() => {
    composer?.setPixelRatio(dpr);
    composer?.setSize(size.width, size.height);
  }, [composer, size, dpr]);
  useEffect(() => () => composer?.dispose(), [composer]);

  const slow = useRef({ since: 0, frames: 0, bad: 0 });
  useFrame(({ clock }, delta) => {
    const t = time.current;
    const shot = shotAt(t);
    const s = t - shot.at;
    const k = clamp(s / shot.length);
    const cam = camera as PerspectiveCamera;
    const e = earthState.current;
    const st = shipState.current;
    const [S, E] = [ship.current!, earth.current!];
    const wall = clock.elapsedTime;

    // ---- defaults, changed by the shots below
    let fov = 36;
    let shake = 0;
    Object.assign(st, { emergency: 0, thrust: 0, torn: 0 });
    Object.assign(e, { flash: 0, blackout: 0 });
    debris.current = heat.current = 0;
    S.visible = true;
    S.position.set(0, 0, 0);
    S.rotation.set(0, 0, 0);
    rock.current!.visible = false;
    sun.current!.intensity = 4.2;
    bounce.current!.intensity = 0.35;
    red.current!.intensity = 0;
    cam.up.set(0, 1, 0);
    const look = v.look.set(0, 0, 0);
    const globe = (x: number, y: number, z: number, lon: number, lat: number, towards: [number, number, number]) => {
      E.position.set(x, y, z);
      const f = face(lon, lat, v.dir.set(...towards).normalize());
      spin.current.set(f.pitch, f.yaw, 0);
    };

    const shots: Record<ShotId, () => void> = {
      // Sunrise over the limb; the ship slides out of the dark, close enough to feel its size.
      homeward: () => {
        globe(-250, -640, -560, 40, 18, [0.2, 0.8, 0.5]);
        e.sun.set(0.86, 0.12 + k * 0.1, -0.5);
        S.position.set(mix(46, 8, ease(k * 1.05)), mix(7, 3.5, k), mix(-30, -46, k));
        S.rotation.set(0.05, 0.95, 0.12);
        path([[-30, 2, 30], [-20, 1, 24], [-9, -1, 16]], ease(k), cam.position);
        look.set(mix(-20, 4, ease(k)), mix(-14, 1, ease(k)), -60);
        fov = mix(40, 34, k);
        st.thrust = 0.15;
      },
      // Along the hull: the turning ring, cabin lights, the planet ahead.
      hull: () => {
        globe(120, -330, -1050, 20, 22, [0, 0.4, 0.9]);
        e.sun.set(-0.7, 0.55, 0.25);
        path([[-13, 5.5, 27], [-15, 3, 8], [-11, 2.4, -12], [-9.5, 2.2, -25]], ease(k * 0.96), cam.position);
        look.set(mix(0, 4, k), mix(-1, 0.4, k), mix(-6, -62, ease(k)));
        fov = 42;
      },
      // From behind: the fragment overtakes the ship on its way to Earth.
      fragment: () => {
        globe(40, -120, -1280, 62, 8, [0, 0.05, 1]);
        e.sun.set(0.75, 0.35, 0.45);
        S.position.set(-9, -5, -26);
        S.rotation.set(0.02, 0.09, -0.12);
        const go = ease(k * 0.98);
        const r = rock.current!;
        r.visible = true;
        path([[26, 20, 78], [12.5, 8.5, -4], [11, 2, -110], [26, -40, -640]], go, r.position);
        r.rotation.set(0.14, -0.06, wall * 0.22);
        path([[-3, 3, 37], [0, 2, 34], [2, 1.5, 31]], k, cam.position);
        look.set(mix(7, 4, go), mix(6, -5, go), -60);
        shake = 0.1 * Math.exp(-(((s - 2.6) / 1.1) ** 2)) * 3;
        fov = 44;
      },
      // Night over India. A flash in the ocean, then the lights of every city go out.
      silence: () => {
        S.visible = false;
        globe(0, 0, 0, 78, 19, [0, 0, 1]);
        e.sun.set(-0.93, 0.2, -0.55);
        cam.position.set(mix(70, 10, k), mix(-110, -20, k), mix(1290, 1480, ease(k)));
        look.set(0, mix(-40, 0, k), 0);
        const hit = s - 2.2;
        e.flash = hit < 0 ? 0 : Math.exp(-hit * 0.75) * Math.min(1, hit * 9);
        e.blackout = hit < 0 ? 0 : 3.4 * ease((hit - 0.7) / 5.6);
        fov = 38;
      },
      // Emergency power. The wing tears off and the ship starts to tumble.
      override: () => {
        globe(-60, -760, -260, 84, 4, [0, 1, 0.2]);
        e.sun.set(0.4, 0.35, -0.85);
        st.emergency = 1;
        st.torn = ease((s - 1.1) / 9) * 1.15;
        st.thrust = Math.sin(wall * 31) > 0.3 ? 0.7 : 0.1;
        debris.current = s > 1 ? 1 : 0;
        S.rotation.set(-0.12 + s * 0.016, 0.35 + s * 0.02, 0.1 + ease(s / 10) * 0.75);
        S.position.set(0, -s * 0.15, 0);
        path([[-27, 8, 9], [-23, 4, -3], [-17, 5, -30], [-12, 7, -44]], ease(k), cam.position);
        look.set(mix(-6, 0, k), 0, mix(-6, -20, k));
        shake = 0.22 + 0.5 * Math.exp(-s * 1.4) + 0.3 * Math.exp(-(((s - 4.4) / 0.5) ** 2));
        red.current!.intensity = 380 * (0.55 + 0.45 * Math.sin(wall * 6.5));
        sun.current!.intensity = 2.6;
        fov = 46;
      },
      // Falling into the air, burning.
      descent: () => {
        globe(0, -655, -190, 76, 15, [0, 1, 0.15]);
        e.sun.set(-0.5, 0.25, -0.8);
        st.emergency = 1;
        st.torn = 1.6;
        heat.current = ease(s / 3.2);
        S.rotation.set(-0.3 - k * 0.16, 0.12, 0.85 + s * 0.2);
        S.position.set(0, -2 - k * 6, -24 - k * 10);
        path([[12, 8, 36], [8, 5, 28], [2, 2, 18]], ease(k), cam.position);
        look.set(0, -3 - k * 8, -36);
        shake = 0.3 + k * 1.15;
        sun.current!.intensity = 1.6;
        red.current!.intensity = 2600 * heat.current;
        red.current!.color.set('#ff7a2e');
        cam.up.set(Math.sin(s * 0.24) * 0.5, 1, 0);
        fov = mix(44, 58, k);
      },
      dark: () => {
        S.visible = false;
        E.position.set(0, -9e3, 0);
        look.set(0, 0, -1);
      },
      title: () => {
        S.visible = false;
        globe(0, -700, -330, 72, 22, [0, 0.95, 0.3]);
        e.blackout = 4;
        e.sun.set(0.35, 0.02 + k * 0.1, -0.94);
        cam.position.set(0, mix(-12, 4, k), 20);
        look.set(0, -44, -300);
        fov = 48;
      },
    };
    if (shot.id !== 'descent') red.current!.color.set('#ff2a18');
    shots[shot.id]();

    if (shake > 0.001) {
      const n = (f: number, o: number) => Math.sin(wall * f + o) + 0.6 * Math.sin(wall * f * 2.3 + o * 3);
      cam.position.x += n(19, 0) * shake * 0.16;
      cam.position.y += n(23, 2) * shake * 0.16;
      look.x += n(17, 4) * shake * 0.5;
      look.y += n(21, 1) * shake * 0.5;
    }
    cam.lookAt(look);
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    const l = sun.current!;
    l.position.copy(S.position).addScaledVector(v.dir.copy(e.sun).normalize(), 120);
    l.target.position.copy(S.position);
    l.target.updateMatrixWorld();
    red.current!.position.set(S.position.x - 8, S.position.y + (shot.id === 'descent' ? -10 : 7), S.position.z - 8);

    if (composer) composer.render(delta);
    else gl.render(scene, camera);

    // Too slow for a film: let the page show stills instead.
    const m = slow.current;
    m.frames++;
    m.since += delta;
    if (m.since > 1) {
      const fps = m.frames / m.since;
      m.bad = fps < 18 && t > 2 ? m.bad + 1 : 0;
      m.since = m.frames = 0;
      if (m.bad >= 3) onSlow();
    }
  }, 1);

  return (
    <>
      <Stars />
      <directionalLight ref={sun} color="#fff4e2" castShadow={q.shadow > 0} shadow-mapSize={[q.shadow || 512, q.shadow || 512]} shadow-camera-left={-40} shadow-camera-right={40} shadow-camera-top={40} shadow-camera-bottom={-40} shadow-camera-near={20} shadow-camera-far={220} shadow-bias={-0.0006} shadow-normalBias={0.05} />
      <hemisphereLight ref={bounce} args={['#1b2a44', '#5b86c4', 0.35]} />
      <pointLight ref={red} distance={90} decay={1.7} intensity={0} />
      <group ref={earth}>
        <Earth state={earthState} rotation={spin} />
      </group>
      <group ref={ship}>
        <Ship state={shipState} />
        <Debris amount={debris} />
        <Plasma heat={heat} />
      </group>
      <Fragment group={rock} />
    </>
  );
}

function Ready({ onReady, time }: { onReady: () => void; time: RefObject<number> }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    // Everything is built before the film starts, so the first seconds don't stutter.
    gl.compile(scene, camera);
    onReady();
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__film = { gl, scene, camera, time };
  }, [gl, scene, camera, onReady, time]);
  return null;
}

/** The pictures of the opening film. The page owns the clock. */
export default function IntroFilm({ time, graphics, onReady, onFail }: { time: RefObject<number>; graphics: Graphics; onReady: () => void; onFail: () => void }) {
  const q = PRESET[graphics];
  return (
    <Canvas
      dpr={Math.min(q.dpr, window.devicePixelRatio || 1)}
      shadows={q.shadow ? { type: PCFShadowMap } : false}
      camera={{ fov: 40, near: 0.3, far: 9000, position: [0, 0, 30] }}
      gl={{ antialias: !q.bloom, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      onCreated={({ gl, scene }) => {
        gl.setClearColor('#000000');
        scene.background = null;
        gl.domElement.addEventListener('webglcontextlost', onFail);
      }}
    >
      <Suspense fallback={null}>
        <Director time={time} graphics={graphics} onSlow={onFail} />
        <Ready onReady={onReady} time={time} />
      </Suspense>
    </Canvas>
  );
}
