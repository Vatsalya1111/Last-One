/**
 * Turns the raw CC0 downloads into the web-ready files in public/assets3d.
 * Not part of the app build: run it only when an asset changes (docs/ASSETS.md).
 *
 *   node build.mjs <raw folder> <output folder>
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const [raw, out] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
for (const d of ['characters', 'props', 'textures']) await fs.mkdir(path.join(out, d), { recursive: true });
const size = async (f) => `${((await fs.stat(f)).size / 1024).toFixed(0)} kB`;

// ------------------------------------------------------------- animations
// The Universal Animation Library names bones DEF-*.L/R; the characters use the
// Unreal convention. Rest poses are identical, so renaming is enough.
const CLIPS = {
  Idle_Loop: 'idle', Walk_Loop: 'walk', Jog_Fwd_Loop: 'run', Sprint_Loop: 'sprint',
  Crouch_Idle_Loop: 'crouchIdle', Crouch_Fwd_Loop: 'crouchWalk',
  Jump_Start: 'jump', Jump_Loop: 'fall', Jump_Land: 'land',
  Interact: 'interact', PickUp_Table: 'pickup', Hit_Chest: 'hit', Death01: 'death',
  Swim_Fwd_Loop: 'swim', Swim_Idle_Loop: 'swimIdle', Fixing_Kneeling: 'kneel',
};
const BONES = { hips: 'pelvis', 'spine.001': 'spine_01', 'spine.002': 'spine_02', 'spine.003': 'spine_03', neck: 'neck_01', head: 'Head' };
for (const [side, s] of [['L', 'l'], ['R', 'r']]) {
  Object.assign(BONES, {
    [`shoulder.${side}`]: `clavicle_${s}`, [`upper_arm.${side}`]: `upperarm_${s}`, [`forearm.${side}`]: `lowerarm_${s}`, [`hand.${side}`]: `hand_${s}`,
    [`thigh.${side}`]: `thigh_${s}`, [`shin.${side}`]: `calf_${s}`, [`foot.${side}`]: `foot_${s}`, [`toe.${side}`]: `ball_${s}`,
  });
  for (const f of ['f_index', 'f_middle', 'f_ring', 'f_pinky', 'thumb'])
    for (const n of [1, 2, 3]) BONES[`${f}.0${n}.${side}`] = `${f.replace('f_', '')}_0${n}_${s}`;
}
{
  const doc = await io.read(path.join(raw, 'ual/AnimationLibrary_Godot_Standard.gltf'));
  const root = doc.getRoot();
  for (const n of root.listNodes()) {
    const b = n.getName().replace(/^DEF-/, '');
    if (BONES[b]) n.setName(BONES[b]);
    n.setMesh(null).setSkin(null);
  }
  for (const a of root.listAnimations()) {
    if (!CLIPS[a.getName()]) {
      a.dispose();
      continue;
    }
    a.setName(CLIPS[a.getName()]);
    for (const c of a.listChannels()) {
      const bone = c.getTargetNode()?.getName();
      // Keep rotations, plus the pelvis position (breathing, crouching). The game moves the body.
      const keep = bone && bone !== 'root' && (c.getTargetPath() === 'rotation' || (bone === 'pelvis' && c.getTargetPath() === 'translation'));
      if (!keep) c.dispose();
    }
  }
  root.listMeshes().forEach((m) => m.dispose());
  root.listSkins().forEach((s) => s.dispose());
  root.listMaterials().forEach((m) => m.dispose());
  await doc.transform(resample(), prune({ keepLeaves: true }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const f = path.join(out, 'characters/animations.glb');
  await io.write(f, doc);
  console.log('animations', root.listAnimations().map((a) => a.getName()).join(' '), await size(f));
}

// ------------------------------------------------------------- characters
/** 0 at a, 1 at b, smooth in between; a may be larger than b. */
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Cheap smooth 3D noise in -1..1, for cloth folds and hair clumps. */
const noise = (x, y, z) => (Math.sin(x * 1.7 + y * 2.3 + Math.sin(z * 1.9)) + Math.sin(y * 3.1 - x * 1.3 + Math.sin(x * 2.7)) + Math.sin(z * 2.9 + y * 1.1)) / 3;

async function character(id, file, o) {
  const doc = await io.read(path.join(raw, `char/char/${file}`));
  const root = doc.getRoot();
  const buffer = root.listBuffers()[0];
  const node = root.listNodes().filter((n) => n.getMesh()).sort((a, b) => b.getMesh().listPrimitives()[0].getIndices().getCount() - a.getMesh().listPrimitives()[0].getIndices().getCount())[0];
  const prim = node.getMesh().listPrimitives()[0];
  const joints = node.getSkin().listJoints().map((j) => j.getName());
  const A = (k) => prim.getAttribute(k).getArray();
  const pos = A('POSITION');
  const nor = A('NORMAL');
  const uv = A('TEXCOORD_0');
  const jn = A('JOINTS_0');
  const wt = A('WEIGHTS_0');
  const idx = prim.getIndices().getArray();
  const n = pos.length / 3;

  // Dominant bone per vertex, and normals averaged across UV seams so shells don't tear.
  const bone = Array.from({ length: n }, (_, i) => {
    let best = 0;
    for (let k = 1; k < 4; k++) if (wt[i * 4 + k] > wt[i * 4 + best]) best = k;
    return joints[jn[i * 4 + best]];
  });
  const sum = new Map();
  const key = (i) => `${pos[i * 3].toFixed(4)},${pos[i * 3 + 1].toFixed(4)},${pos[i * 3 + 2].toFixed(4)}`;
  for (let i = 0; i < n; i++) {
    const s = sum.get(key(i)) ?? [0, 0, 0];
    for (let k = 0; k < 3; k++) s[k] += nor[i * 3 + k];
    sum.set(key(i), s);
  }
  const avg = (i) => {
    const s = sum.get(key(i));
    const l = Math.hypot(...s) || 1;
    return s.map((v) => v / l);
  };
  const P = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  const is = (i, ...names) => names.some((b) => bone[i].startsWith(b));

  /** Copy the triangles whose vertices all satisfy `pick` into a new skinned mesh, moved by `move`. */
  const piece = (name, material, pick, move) => {
    const map = new Map();
    const tris = [];
    for (let t = 0; t < idx.length; t += 3) {
      const tri = [idx[t], idx[t + 1], idx[t + 2]];
      if (!tri.every(pick)) continue;
      for (const v of tri) {
        if (!map.has(v)) map.set(v, map.size);
        tris.push(map.get(v));
      }
    }
    const src = [...map.keys()];
    const p2 = new Float32Array(src.length * 3);
    src.forEach((v, i) => p2.set(move ? move(P(v), avg(v), v) : P(v), i * 3));
    const take = (arr, k, T) => {
      const r = new T(src.length * k);
      src.forEach((v, i) => r.set(arr.subarray(v * k, v * k + k), i * k));
      return r;
    };
    // Recompute normals for moved shells, welded by source position.
    let n2 = take(nor, 3, Float32Array);
    if (move) {
      const acc = new Map();
      for (let t = 0; t < tris.length; t += 3) {
        const [a, b, c] = [tris[t], tris[t + 1], tris[t + 2]].map((i) => p2.subarray(i * 3, i * 3 + 3));
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        for (let k = 0; k < 3; k++) {
          const id2 = key(src[tris[t + k]]);
          const s = acc.get(id2) ?? [0, 0, 0];
          for (let q = 0; q < 3; q++) s[q] += f[q];
          acc.set(id2, s);
        }
      }
      n2 = new Float32Array(src.length * 3);
      src.forEach((v, i) => {
        const s = acc.get(key(v));
        const l = Math.hypot(...s) || 1;
        n2.set(s.map((x) => x / l), i * 3);
      });
    }
    const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
    const pr = doc
      .createPrimitive()
      .setAttribute('POSITION', acc('VEC3', p2))
      .setAttribute('NORMAL', acc('VEC3', n2))
      .setAttribute('TEXCOORD_0', acc('VEC2', take(uv, 2, Float32Array)))
      .setAttribute('JOINTS_0', acc('VEC4', take(jn, 4, jn.constructor)))
      .setAttribute('WEIGHTS_0', acc('VEC4', take(wt, 4, wt.constructor)))
      .setIndices(acc('SCALAR', new Uint16Array(tris)))
      .setMaterial(material);
    const nd = doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(pr)).setSkin(node.getSkin());
    node.getParentNode().addChild(nd);
    return tris.length / 3;
  };

  const mat = (name, color, rough, metal = 0) => doc.createMaterial(name).setBaseColorFactor([...color, 1]).setRoughnessFactor(rough).setMetallicFactor(metal).setDoubleSided(true);
  const arm = ['clavicle', 'upperarm', 'lowerarm'];
  const torso = ['spine', 'pelvis', ...arm];
  const fold = (p, n, amount, freq) => amount * noise(p[0] * freq, p[1] * freq, p[2] * freq);
  const out1 = (p, n, d) => [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d];
  const wrist = o.wrist;

  const counts = {};
  counts.jacket = piece(
    'Jacket', mat('jacket', [0.2, 0.25, 0.3], 0.92),
    (i) => is(i, ...torso, 'neck_01', 'thigh') && pos[i * 3 + 1] > o.hem && pos[i * 3 + 1] < o.collar && Math.abs(pos[i * 3]) < wrist,
    (p, n) => {
      const x = Math.abs(p[0]);
      const sleeve = smooth(0.2, 0.3, x);
      const cuff = smooth(wrist - 0.05, wrist - 0.01, x);
      const hem = 1 - smooth(o.hem, o.hem + 0.07, p[1]);
      const collar = smooth(o.collar - 0.07, o.collar, p[1]) * (1 - sleeve);
      let d = 0.026 + 0.004 * sleeve - 0.012 * cuff + 0.012 * hem + 0.012 * collar;
      // Hangs loose from the waist instead of following the body.
      d += 0.016 * (1 - smooth(1.0, 1.25, p[1])) * (1 - sleeve);
      d += fold(p, n, 0.0055 * (1 - cuff) * (1 - collar), sleeve > 0.5 ? 34 : 22);
      return out1(p, n, d);
    },
  );
  // The lower part of the jacket is its own tube, so it hangs straight over the hips.
  {
    const SEG = 32;
    const ys = [1.06, 1.01, 0.96, 0.91, 0.86, 0.81];
    const p = [], nn = [], t = [], jj = [], ww = [], tri = [];
    const J = (b) => joints.indexOf(b);
    let a = 0, zn = 0, zx = 0;
    ys.forEach((y, r) => {
      for (let i = 0; i < n; i++) {
        if (Math.abs(pos[i * 3 + 1] - y) > 0.035 || !is(i, 'spine', 'pelvis', 'thigh')) continue;
        a = Math.max(a, Math.abs(pos[i * 3]) + 0.034);
        zn = Math.min(zn, pos[i * 3 + 2] - 0.034);
        zx = Math.max(zx, pos[i * 3 + 2] + 0.034);
      }
      const inset = r === 0 ? 0.012 : 0;
      for (let s = 0; s <= SEG; s++) {
        const th = (s / SEG) * Math.PI * 2;
        const wave = r > 1 ? 0.004 * Math.sin(th * 7 + r) : 0;
        const [c, q] = [Math.cos(th), Math.sin(th)];
        const x = c * (a - inset + wave);
        p.push(x, y, (zn + zx) / 2 + q * ((zx - zn) / 2 - inset + wave));
        const l = Math.hypot(c / a, q / ((zx - zn) / 2));
        nn.push(c / a / l, 0, q / ((zx - zn) / 2) / l);
        t.push(s / SEG, r / 5);
        const k = smooth(1.0, 0.8, y) * 0.55 * Math.min(1, Math.abs(c) * 1.6);
        const up = r === 0 ? 0.6 : r === 1 ? 0.3 : 0;
        jj.push(J('pelvis'), J('spine_01'), J(x > 0 ? 'thigh_l' : 'thigh_r'), 0);
        ww.push((1 - k) * (1 - up), (1 - k) * up, k, 0);
        if (r && s < SEG) {
          const [u, v] = [(r - 1) * (SEG + 1) + s, r * (SEG + 1) + s];
          tri.push(u, u + 1, v, u + 1, v + 1, v);
        }
      }
    });
    const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
    const pr = doc.createPrimitive()
      .setAttribute('POSITION', acc('VEC3', new Float32Array(p))).setAttribute('NORMAL', acc('VEC3', new Float32Array(nn))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(t)))
      .setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(jj))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(ww)))
      .setIndices(acc('SCALAR', new Uint16Array(tri))).setMaterial(root.listMaterials().find((m) => m.getName() === 'jacket'));
    node.getParentNode().addChild(doc.createNode('JacketHem').setMesh(doc.createMesh('JacketHem').addPrimitive(pr)).setSkin(node.getSkin()));
  }
  counts.trousers = piece(
    'Trousers', mat('trousers', [0.03, 0.032, 0.034], 0.95),
    (i) => is(i, 'pelvis', 'thigh', 'calf', 'spine_01') && pos[i * 3 + 1] < o.hem + 0.09 && pos[i * 3 + 1] > 0.2,
    (p, n) => {
      const knee = 1 - Math.min(1, Math.abs(p[1] - o.knee) / 0.12);
      const bag = 1 - smooth(0.26, 0.42, p[1]);
      const d = 0.02 + 0.008 * smooth(o.knee, 0.75, p[1]) + 0.012 * bag + fold(p, n, 0.004 + 0.004 * knee + 0.004 * bag, 30);
      return out1(p, n, p[1] > o.hem ? 0.008 : d);
    },
  );
  counts.boots = piece(
    'Boots', mat('boots', [0.018, 0.015, 0.012], 0.7),
    (i) => is(i, 'calf', 'foot', 'ball') && pos[i * 3 + 1] < 0.3,
    (p, n) => {
      const top = smooth(0.22, 0.29, p[1]);
      const q = out1(p, n, 0.013 + 0.013 * top);
      // Flat sole.
      if (q[1] < 0.022) q[1] = -0.012;
      return q;
    },
  );
  const hairline = (p) => o.eye - 0.055 + smooth(-0.05, 0.085, p[2]) * 0.118;
  counts.hair = piece(
    'Hair', mat('hair', [0.15, 0.1, 0.07], 0.75),
    (i) => is(i, 'Head', 'neck_01') && pos[i * 3 + 1] > hairline(P(i)) - 0.004 && Math.abs(pos[i * 3]) < o.ear,
    (p, n) => {
      const edge = smooth(0, 0.03, p[1] - hairline(p));
      const crown = smooth(o.eye + 0.04, o.eye + 0.11, p[1]);
      const d = 0.002 + edge * (0.011 + 0.008 * crown + 0.0045 * noise(p[0] * 95, p[1] * 30, p[2] * 55));
      return out1(p, n, d);
    },
  );
  // Skin that always stays hidden under the clothes is dropped.
  const covered = (i) => {
    const [x, y] = P(i);
    if (is(i, 'Head', 'neck_01', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb')) return false;
    if (is(i, 'foot', 'ball', 'calf', 'thigh', 'pelvis')) return true;
    // Near the neck the collar can gape, so skin stays there; over the shoulders it goes.
    return (y < o.collar - 0.05 || Math.abs(x) > 0.11) && Math.abs(x) < wrist - 0.04;
  };
  counts.skin = piece('Skin', prim.getMaterial().setName('skin').setDoubleSided(false), (i) => !covered(i), null);
  node.getMesh().dispose();
  node.dispose();
  for (const m of root.listMaterials()) {
    if (/Eyes/.test(m.getName())) m.setName('eyes');
    if (/Hair_/.test(m.getName())) m.setName('brows').setBaseColorFactor([0.08, 0.06, 0.05, 1]).setAlphaMode('OPAQUE');
  }
  root.listNodes().filter((x) => x.getMesh()).forEach((x) => console.log('  ', x.getName(), x.getMesh().listPrimitives()[0].getMaterial().getName()));
  await doc.transform(
    prune({ keepLeaves: true }), dedup(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 84 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeNormal: 10 }),
  );
  const f = path.join(out, `characters/${id}.glb`);
  await io.write(f, doc);
  console.log(id, counts, await size(f));
}
await character('female', 'Superhero_Female_FullBody_clean.gltf', { hem: 0.89, collar: 1.485, wrist: 0.635, knee: 0.5, eye: 1.656, ear: 0.082 });
await character('male', 'Superhero_Male_FullBody_clean.gltf', { hem: 0.91, collar: 1.59, wrist: 0.7, knee: 0.5, eye: 1.7, ear: 0.085 });

// ------------------------------------------------------------------ props
const PROPS = {
  covered_car: { ratio: 0.6, tex: 1024 },
  concrete_road_barrier: { ratio: 0.05, tex: 512 },
  rock_moss_set_01: { ratio: 0.2, tex: 1024 },
  street_lamp_01: { ratio: 0.12, tex: 512 },
  wooden_crate_02: { ratio: 0.5, tex: 512 },
  Barrel_01: { ratio: 1, tex: 512 },
  metal_office_desk: { ratio: 0.5, tex: 512 },
  steel_frame_shelves_03: { ratio: 0.4, tex: 512 },
  rock_face_01: { ratio: 0.3, tex: 1024 },
};
for (const [name, { ratio, tex }] of Object.entries(PROPS)) {
  const doc = await io.read(path.join(raw, `ph/${name}/${name}.gltf`));
  const steps = [prune(), dedup(), weld()];
  if (ratio < 1) steps.push(simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.01 }));
  await doc.transform(...steps, textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 80, resize: [tex, tex] }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const f = path.join(out, `props/${name.toLowerCase()}.glb`);
  await io.write(f, doc);
  const tris = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + p.getIndices().getCount() / 3, 0);
  console.log(name, Math.round(tris), 'tris', doc.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => n.getName()).join(','), await size(f));
}

// --------------------------------------------------------- surfaces and sky
for (const f of await fs.readdir(path.join(raw, 'ph/tex'))) {
  const dst = path.join(out, 'textures', f.replace('.jpg', '.webp'));
  await sharp(path.join(raw, 'ph/tex', f)).webp({ quality: f.includes('nor_gl') ? 86 : 78 }).toFile(dst);
  console.log(path.basename(dst), await size(dst));
}
await fs.copyFile(path.join(raw, 'ph/sky.hdr'), path.join(out, 'sky.hdr'));

