import { Suspense, useEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { ACESFilmicToneMapping, HalfFloatType, PCFShadowMap, Vector2, Vector3, WebGLRenderTarget, type Group, type PerspectiveCamera, type PointLight, type SpotLight } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { CORE, CORE_SCALE, SHAFT, chamber, chamberGlows } from '../game/disasters/facility/world3d';
import { mouthAt } from '../game/orion/face';
import type { Beat, Shot } from '../game/orion/finale';
import { Orion, orionAtRest, type OrionState } from '../game/orion/Orion';
import { Buildings, Lighting } from '../game/world3d/Environment';
import { Glows } from '../game/world3d/Glows';
import { PlayerCharacter } from '../game/world3d/PlayerCharacter';
import { QUALITY } from '../game/world3d/quality';
import { player } from '../game/world3d/state';
import { setDread } from '../services/audio';
import type { Character } from '../store/gameStore';
import type { Graphics } from '../store/settingsStore';

/** What the page tells the picture. */
export interface Scene {
  beat: Beat | null;
  /** Counts beats, so that the same shot twice still starts again. */
  n: number;
  /** Clock time in ms at which ORION began to speak, or null while it is silent. */
  speaking: number | null;
  /** Time at which its last word began, if the browser says so. */
  word: number | null;
}

const BLOOM = { low: 0, medium: 2, high: 4 } as const;
const YOU: [number, number, number] = [61.5, 0, 25];
const [CX, CY, CZ] = CORE;
type P = [number, number, number];
/** Camera path and target of each shot, in metres, and how wide it looks. */
const SHOTS: Record<Shot, { from: P; to: P; look: P; look2?: P; fov: number; seconds: number }> = {
  approach: { from: [55.2, 2.3, 26.9], to: [58.2, 1.75, 26.1], look: [66, 4.6, 24.6], fov: 46, seconds: 16 },
  assemble: { from: [59.2, 0.9, 27.4], to: [60, 1.2, 26.5], look: [CX, 5.4, CZ], look2: [CX, 6.1, CZ], fov: 54, seconds: 8 },
  face: { from: [CX - 9.6, CY - 1.4, CZ + 0.9], to: [CX - 7.9, CY - 1, CZ + 0.5], look: [CX, CY - 0.1, CZ], fov: 46, seconds: 14 },
  eye: { from: [CX - 4.6, CY + 0.2, CZ + 0.35], to: [CX - 3.9, CY + 0.28, CZ + 0.5], look: [CX - 1.3, CY + 0.38, CZ + 0.75], fov: 30, seconds: 9 },
  mouth: { from: [CX - 5, CY - 2, CZ - 0.9], to: [CX - 4.3, CY - 1.8, CZ - 0.5], look: [CX - 1.3, CY - 1.1, CZ], fov: 36, seconds: 10 },
  side: { from: [CX - 5.4, CY - 1.6, CZ + 7.2], to: [CX - 6.4, CY - 1.1, CZ + 6], look: [CX - 0.6, CY - 0.1, CZ], fov: 44, seconds: 14 },
  over: { from: [CX + 0.2, CY + 0.9, CZ + 6.2], to: [CX - 0.4, CY + 0.7, CZ + 5.6], look: [YOU[0] + 2.6, 3.1, YOU[2]], fov: 50, seconds: 14 },
  you: { from: [63.6, 1.15, 23.9], to: [63.2, 1.3, 24.1], look: [YOU[0], 1.5, YOU[2]], fov: 30, seconds: 12 },
  wide: { from: [55.6, 9.5, 36], to: [56.6, 11, 34], look: [CX - 1.5, 4.6, CZ], fov: 52, seconds: 16 },
  // While the player chooses: the face above, room for words below
  listen: { from: [CX - 10.6, CY - 0.6, CZ + 0.3], to: [CX - 9.9, CY - 0.6, CZ - 0.3], look: [CX, CY - 1.9, CZ], fov: 46, seconds: 20 },
  ruin: { from: [56.5, 1.6, 29.4], to: [55.2, 2.4, 30.4], look: [64, 2.1, 25], fov: 50, seconds: 18 },
};

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

function Director({ scene: told, graphics, onSlow }: { scene: RefObject<Scene>; graphics: Graphics; onSlow: () => void }) {
  const orion = useRef<OrionState>(orionAtRest());
  const lamps = useRef<Group>(null);
  const key = useRef<SpotLight>(null);
  const fill = useRef<PointLight>(null);
  const blush = useRef<PointLight>(null);
  const m = useRef({ n: -1, since: 0, shot: 'approach' as Shot, form: 0, power: 0.55, calm: 0, rage: 0, fall: false, lights: 1 });
  const v = useMemo(() => ({ eye: new Vector3(), look: new Vector3(), local: new Vector3() }), []);
  const { gl, scene, camera, size } = useThree();
  const dpr = useThree((s) => s.viewport.dpr);
  const samples = BLOOM[graphics];

  const composer = useMemo(() => {
    if (!samples) return null;
    const c = new EffectComposer(gl, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples }));
    c.addPass(new RenderPass(scene, camera));
    c.addPass(new UnrealBloomPass(new Vector2(256, 256), 0.55, 0.7, 0.85));
    c.addPass(new OutputPass());
    return c;
  }, [gl, scene, camera, samples]);
  useEffect(() => {
    composer?.setPixelRatio(dpr);
    composer?.setSize(size.width, size.height);
  }, [composer, size, dpr]);
  useEffect(() => () => composer?.dispose(), [composer]);
  useEffect(() => {
    const l = key.current;
    if (!l) return;
    l.target.position.set(CX - 1, CY, CZ);
    scene.add(l.target);
    return () => void scene.remove(l.target);
  }, [scene]);
  useEffect(() => () => setDread(null), []);

  const slow = useRef({ since: 0, frames: 0, bad: 0, time: 0 });
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const s = m.current;
    const t = clock.elapsedTime;
    const { beat, n, speaking, word } = told.current;
    if (beat && n !== s.n) {
      // The same view goes on moving instead of jumping back.
      if (beat.shot !== s.shot || s.n < 0) s.since = t;
      s.n = n;
      s.shot = beat.shot;
      for (const k of ['form', 'power', 'calm', 'rage', 'lights'] as const) if (beat[k] !== undefined) s[k] = beat[k];
      // Starting over after an ending puts the pieces back.
      if (beat.fall) s.fall = true;
      else if (beat.form === 0) {
        s.fall = false;
        orion.current.fall = 0;
      }
      if (beat.act) player.action = { clip: 'interact', left: 2.4, lock: true };
    }
    if (player.action) {
      player.action.left -= dt;
      if (player.action.left <= 0) player.action = null;
    }

    const o = orion.current;
    const towards = (a: number, b: number, speed: number) => a + (b - a) * (1 - Math.exp(-speed * dt));
    // Putting the face together takes its time; the shader spreads the pieces over it.
    o.form += Math.max(-dt / 2.2, Math.min(dt / 3.2, s.form - o.form));
    o.power = towards(o.power, s.power, 2);
    o.calm = towards(o.calm, s.calm, 1.2);
    o.rage = towards(o.rage, s.rage, s.rage > o.rage ? 6 : 1.5);
    if (s.fall) o.fall += dt;
    const now = performance.now();
    const open = speaking === null || s.fall ? 0 : mouthAt((now - speaking) / 1000, word === null ? null : (now - word) / 1000);
    o.mouth = towards(o.mouth, open, open > o.mouth ? 26 : 15);
    setDread(s.fall ? 0 : 0.35 + o.rage * 0.5, speaking === null ? 0 : (0.35 + o.mouth * 0.65) * (1 - o.calm * 0.7));

    // ---- camera
    const shot = SHOTS[s.shot];
    const k = Math.min(1, (t - s.since) / shot.seconds);
    const ease = k * (2 - k);
    v.eye.set(mix(shot.from[0], shot.to[0], ease), mix(shot.from[1], shot.to[1], ease), mix(shot.from[2], shot.to[2], ease));
    const to = shot.look2 ?? shot.look;
    v.look.set(mix(shot.look[0], to[0], ease), mix(shot.look[1], to[1], ease), mix(shot.look[2], to[2], ease));
    // Held by hand, and shaking with its anger
    const hand = 0.012 + o.rage * 0.05;
    v.eye.x += (Math.sin(t * 0.9) + Math.sin(t * 11) * o.rage) * hand;
    v.eye.y += (Math.sin(t * 1.3 + 2) + Math.sin(t * 13) * o.rage) * hand;
    camera.position.copy(v.eye);
    camera.lookAt(v.look);
    const cam = camera as PerspectiveCamera;
    if (cam.fov !== shot.fov) {
      cam.fov = shot.fov;
      cam.updateProjectionMatrix();
    }
    // It looks at whoever is closest to being looked at: into the lens up close, else at the survivor.
    const close = s.shot === 'eye' || s.shot === 'face' || s.shot === 'mouth' || s.shot === 'listen';
    const [lx, ly, lz] = close ? [camera.position.x, camera.position.y, camera.position.z] : [YOU[0], 1.5, YOU[2]];
    v.local.set(lz - CZ, ly - CY, CX - lx);
    o.look.lerp(v.local, 1 - Math.exp(-4 * dt));

    // ---- light
    const off = s.lights <= 0 && o.fall > 0.15;
    if (lamps.current) lamps.current.visible = !off;
    if (key.current) key.current.intensity = towards(key.current.intensity, (off ? 0 : 260) * (0.6 + o.calm * 0.9), 2);
    // After the end, only the emergency lamp by the door
    if (fill.current) fill.current.intensity = towards(fill.current.intensity, off && o.fall > 1.2 ? 70 : 0, 1.2);

    // Its light on the survivor's face
    if (blush.current) {
      blush.current.color.set(o.calm > 0.5 ? '#62d4ea' : '#ff3a22');
      blush.current.intensity = off ? 0 : o.power * (5 + o.mouth * 5);
    }

    if (composer) composer.render(delta);
    else gl.render(scene, camera);

    const f = slow.current;
    f.frames++;
    f.since += delta;
    f.time += delta;
    if (f.since > 1) {
      f.bad = f.frames / f.since < 12 && f.time > 5 ? f.bad + 1 : 0;
      f.since = f.frames = 0;
      if (f.bad >= 4) onSlow();
    }
  }, 1);

  return (
    <>
      <group ref={lamps}>
        <Glows items={chamberGlows} />
      </group>
      <spotLight ref={key} position={[CX - 9, SHAFT - 1.5, CZ - 9]} color="#a9c8d8" angle={0.5} penumbra={0.8} distance={40} decay={1.4} intensity={150} />
      <pointLight ref={fill} position={[54.2, 3.6, 25]} color="#ffb05a" distance={30} decay={1.4} intensity={0} />
      <pointLight ref={blush} position={[YOU[0] + 2.1, 2.4, YOU[2] + 0.9]} distance={7} decay={1.6} intensity={0} />
      <group position={CORE} rotation={[0, -Math.PI / 2, 0]} scale={CORE_SCALE}>
        <Orion state={orion} count={graphics === 'low' ? 5000 : 9000} floor={-CY / CORE_SCALE} roof={(SHAFT - CY) / CORE_SCALE} />
      </group>
    </>
  );
}

function Ready({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    gl.compile(scene, camera);
    onReady();
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__finale = { gl, scene, camera };
  }, [gl, scene, camera, onReady]);
  return null;
}

const mood = { fog: '#050608', fogNear: 12, fogFar: 70, sun: '#8fb3c4', sunPower: 0.05, sky: 0.02, ambient: 0.2 };

/** The core chamber, the survivor, and ORION face to face. The page decides what is said and when. */
export default function Finale({ scene, graphics, character, onReady, onFail }: { scene: RefObject<Scene>; graphics: Graphics; character: Character; onReady: () => void; onFail: () => void }) {
  const q = QUALITY[graphics];
  useMemo(() => {
    Object.assign(player, { pos: { x: YOU[0], y: 0, z: YOU[2] }, speed: 0, frozen: true, action: null, swimming: false, crouched: false, airborne: false, facing: Math.PI / 2 });
  }, []);
  return (
    <Canvas
      dpr={Math.min(graphics === 'low' ? 0.75 : graphics === 'medium' ? 1 : 1.5, window.devicePixelRatio || 1)}
      shadows={q.shadow ? { type: PCFShadowMap } : false}
      camera={{ fov: 46, near: 0.1, far: 120, position: SHOTS.approach.from }}
      gl={{ antialias: !BLOOM[graphics], powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1 }}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', onFail)}
    >
      <Suspense fallback={null}>
        <Physics paused>
          <Buildings boxes={chamber} skyline={[]} quality={q} />
        </Physics>
        <Lighting quality={q} mood={mood} lamps={[]} />
        <group position={YOU} rotation={[0, Math.PI / 2, 0]}>
          <PlayerCharacter character={character} />
        </group>
        <Director scene={scene} graphics={graphics} onSlow={onFail} />
        <Ready onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}
