/** Prints clip lengths and the ground speed of each walk cycle: node scripts/assets/measure.mjs public/assets3d/characters/animations.glb */
import fs from 'node:fs';
import { AnimationMixer, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const b = fs.readFileSync(process.argv[2]);
const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
const mixer = new AnimationMixer(g.scene);
const N = 60;
for (const clip of g.animations) {
  mixer.stopAllAction();
  mixer.clipAction(clip).play();
  const feet = ['ball_l', 'ball_r'].map((n) => g.scene.getObjectByName(n));
  const samples = [];
  let last = null;
  let low = 9;
  for (let i = 0; i < N; i++) {
    mixer.setTime((clip.duration * i) / N);
    g.scene.updateMatrixWorld(true);
    const p = feet.map((f) => f.getWorldPosition(new Vector3()));
    const k = p[0].y < p[1].y ? 0 : 1;
    low = Math.min(low, p[k].y);
    if (last) samples.push([p[k].y, -(p[k].z - last[k].z) / (clip.duration / N)]);
    last = p;
  }
  const planted = samples.filter(([y]) => y < low + 0.02).map(([, v]) => v).sort((x, y) => x - y);
  console.log(clip.name.padEnd(11), `${clip.duration.toFixed(2)} s  lowest foot ${low.toFixed(3)} m  speed ${planted[planted.length >> 1]?.toFixed(2)} m/s`);
}
