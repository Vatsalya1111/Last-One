import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { AnimationMixer, CatmullRomCurve3, Color, CylinderGeometry, Group, LoopOnce, LoopRepeat, Mesh, MeshStandardMaterial, TubeGeometry, Vector3, type AnimationAction, type BufferGeometry, type Object3D } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { Character } from '../../store/gameStore';
import { HAIR, OUTFIT, SKIN } from '../../components/ui';
import { asset } from './assets';
import { locomotionClip, type Clip } from './motion';
import { player } from './state';

/**
 * Ground speed at which each clip plays at normal speed, in m/s. The feet match at about 1.05, 5.8, 9 and 0.7
 * (scripts/assets/measure.mjs); run and sprint are set lower because slow-motion legs look worse than a little sliding.
 */
const CLIP_SPEED: Partial<Record<Clip, number>> = { walk: 1.2, run: 4.6, sprint: 7.2, crouchWalk: 0.9 };
const ONCE: Clip[] = ['jump', 'land', 'interact', 'pickup', 'hit', 'death'];
/** Average colour of the pack's skin texture; dividing by it lets the palette colour through. */
const SKIN_BASE: Record<'male' | 'female', string> = { female: '#a87858', male: '#a87858' };

const ANIMATIONS = asset('characters/animations.glb');
const BODY_URL = { male: asset('characters/male.glb'), female: asset('characters/female.glb') };

/** Backpack, bedroll and straps, fixed to the chest bone. Shaped on the smaller body, in rest-pose metres. */
function wearBackpack(root: Object3D, broad: boolean) {
  const chest = root.getObjectByName('spine_03');
  if (!chest) return;
  root.updateMatrixWorld(true);
  const block = (w: number, h: number, d: number, x: number, y: number, z: number) => new RoundedBoxGeometry(w, h, d, 3, 0.035).translate(x, y, z);
  const strap = (side: number) =>
    new TubeGeometry(
      new CatmullRomCurve3([[0.1, 1.41, -0.16], [0.105, 1.49, -0.06], [0.11, 1.475, 0.06], [0.115, 1.36, 0.145], [0.13, 1.2, 0.14], [0.17, 1.1, 0.02], [0.14, 1.08, -0.16]].map(([x, y, z]) => new Vector3(x * side, y, z))),
      24, 0.016, 6,
    );
  const roll = new CylinderGeometry(0.062, 0.062, 0.36, 14).rotateZ(Math.PI / 2).translate(0, 1.505, -0.235).toNonIndexed();
  const parts: [string, number, BufferGeometry][] = [
    ['#3a3a2c', 0.9, mergeGeometries([block(0.31, 0.4, 0.15, 0, 1.25, -0.235), block(0.24, 0.17, 0.07, 0, 1.15, -0.325), block(0.07, 0.2, 0.11, 0.18, 1.16, -0.23), block(0.07, 0.2, 0.11, -0.18, 1.16, -0.23), block(0.29, 0.1, 0.17, 0, 1.425, -0.24)])],
    ['#1d1c19', 0.8, mergeGeometries([strap(1), strap(-1)])],
    ['#5a4632', 1, roll],
  ];
  const pack = new Group();
  for (const [color, roughness, geometry] of parts) {
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ color, roughness }));
    mesh.castShadow = mesh.receiveShadow = true;
    pack.add(mesh);
  }
  if (broad) {
    pack.scale.set(1.2, 1.06, 1.28);
    pack.position.y = -0.03;
  }
  pack.applyMatrix4(chest.matrixWorld.clone().invert().multiply(root.matrixWorld));
  chest.add(pack);
}

/** The player's survivor: body, clothes and colours from the saved character, with blended animations. */
export function PlayerCharacter({ character }: { character: Character }) {
  const type = character.gender === 'female' ? 'female' : 'male';
  const source = useGLTF(BODY_URL[type], false, true);
  const anims = useGLTF(ANIMATIONS, false, true);

  const { root, materials } = useMemo(() => {
    const root = cloneSkinned(source.scene) as Object3D;
    const materials: Record<string, MeshStandardMaterial> = {};
    root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const src = o.material as MeshStandardMaterial;
      o.material = materials[src.name] ??= src.clone();
      o.castShadow = true;
      o.receiveShadow = true;
      // Bounds come from the rest pose, so culling would hide the model in some poses.
      o.frustumCulled = false;
    });
    wearBackpack(root, type === 'male');
    return { root, materials };
  }, [source, type]);

  useEffect(() => {
    const base = new Color(SKIN_BASE[type]);
    const skin = new Color(SKIN[character.skin % SKIN.length]);
    materials.skin?.color.setRGB(skin.r / base.r, skin.g / base.g, skin.b / base.b);
    materials.jacket?.color.set(OUTFIT[character.outfit % OUTFIT.length]).multiplyScalar(0.55);
    materials.hair?.color.set(HAIR[character.hair % HAIR.length]);
    materials.brows?.color.set(HAIR[character.hair % HAIR.length]).multiplyScalar(0.6);
  }, [materials, type, character.skin, character.outfit, character.hair]);

  const { mixer, actions } = useMemo(() => {
    // Bodies differ in leg length: scale the hip height so the feet stay on the ground.
    const hip = (o: Object3D) => o.getObjectByName('pelvis')!.position.length();
    const ratio = hip(source.scene) / hip(anims.scene);
    const mixer = new AnimationMixer(root);
    const actions = {} as Record<Clip, AnimationAction>;
    for (const original of anims.animations) {
      const clip = original.clone();
      for (const t of clip.tracks) if (t.name === 'pelvis.position') t.values = t.values.map((v) => v * ratio);
      const name = clip.name as Clip;
      actions[name] = mixer.clipAction(clip);
      const once = ONCE.includes(name);
      actions[name].setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity);
      actions[name].clampWhenFinished = once;
    }
    return { mixer, actions };
  }, [root, anims, source]);
  const current = useRef<Clip | null>(null);
  useEffect(
    () => () => {
      mixer.stopAllAction();
      current.current = null;
    },
    [mixer],
  );
  const started = useRef<object | null>(null);
  useFrame((_, dt) => {
    const speed = player.frozen ? 0 : player.speed;
    const want = player.action?.clip ?? (player.swimming ? (speed > 0.4 ? 'swim' : 'swimIdle') : locomotionClip(speed, player.crouched, player.airborne && !player.frozen, player.rising));
    const restart = !!player.action && started.current !== player.action;
    started.current = player.action;
    if (want !== current.current || restart || !actions[want].isRunning()) {
      const next = actions[want];
      const prev = current.current && current.current !== want ? actions[current.current] : null;
      const fade = want === 'jump' || want === 'hit' || want === 'land' ? 0.08 : 0.2;
      // Step in phase when changing between walking, running and sprinting.
      const inStep = prev && CLIP_SPEED[want] && CLIP_SPEED[current.current!] ? prev.time / prev.getClip().duration : null;
      if (want !== current.current || restart) {
        next.reset().setEffectiveWeight(1);
        if (inStep !== null) next.time = inStep * next.getClip().duration;
        if (prev) next.crossFadeFrom(prev, fade, false);
        next.play();
        current.current = want;
      }
    }
    const native = CLIP_SPEED[want];
    actions[want].timeScale = native ? Math.min(1.6, Math.max(0.6, speed / native)) : want === 'pickup' || want === 'jump' ? 1.5 : 1;
    mixer.update(Math.min(dt, 0.05));
  });

  return <primitive object={root} />;
}

useGLTF.preload(ANIMATIONS, false, true);
