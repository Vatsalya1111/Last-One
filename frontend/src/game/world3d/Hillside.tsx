import { useEffect, useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import { CylinderCollider, RigidBody, TrimeshCollider } from '@react-three/rapier';
import {
  BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, InstancedMesh, MeshStandardMaterial, Object3D, RepeatWrapping, SRGBColorSpace,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { asset } from './assets';
import type { Quality } from './quality';
import type { World3DSpec } from './spec';
import { terrainIndex, type Terrain } from './terrain';

const tex = (name: string, map: string) => asset(`textures/${name}_${map}.webp`);

/** Hillside: leaf-covered mud that turns to rock where it is steep, with worn trails. `solid` is the part with a collider: x0, x1, z0, z1. */
export function Hillside({ grid, worn, quality, solid }: { grid: Terrain; worn?: (x: number, z: number) => number; quality: Quality; solid: number[] }) {
  const [mud, mudN, rock] = useTexture([tex('brown_mud_leaves_01', 'diffuse'), tex('brown_mud_leaves_01', 'nor_gl'), tex('rock_face_03', 'diffuse')]);
  const { geometry, material, shape } = useMemo(() => {
    for (const t of [mud, mudN, rock]) {
      t.wrapS = t.wrapT = RepeatWrapping;
      t.anisotropy = quality.anisotropy;
      if (t !== mudN) t.colorSpace = SRGBColorSpace;
      t.needsUpdate = true;
    }
    const { nx, nz, x0, z0, step, heights } = grid;
    const pos = new Float32Array(nx * nz * 3);
    const uv = new Float32Array(nx * nz * 2);
    const path = new Float32Array(nx * nz);
    for (let j = 0, k = 0; j < nz; j++)
      for (let i = 0; i < nx; i++, k++) {
        const [x, z] = [x0 + i * step, z0 + j * step];
        pos.set([x, heights[k], z], k * 3);
        uv.set([x / 3.5, -z / 3.5], k * 2);
        path[k] = worn ? worn(x, z) : 0;
      }
    const index = terrainIndex(grid);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setAttribute('worn', new BufferAttribute(path, 1));
    g.setIndex(new BufferAttribute(index, 1));
    g.computeVertexNormals();

    const m = new MeshStandardMaterial({ map: mud, normalMap: mudN, roughness: 0.82, color: '#8d897c' });
    m.onBeforeCompile = (s) => {
      s.uniforms.uRock = { value: rock };
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float worn; varying float vWorn; varying vec3 vGround; varying float vSteep;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorn = worn; vGround = position; vSteep = normal.y;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vWorn; varying vec3 vGround; varying float vSteep; uniform sampler2D uRock;')
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          // Large, soft patches break up the repeating texture.
          float patchy = texture2D(map, vMapUv * 0.083).g + texture2D(map, vMapUv.yx * 0.031).g;
          diffuseColor.rgb *= 0.72 + patchy * 0.9;
          // Trodden earth: the same texture with the leaves averaged away.
          vec3 earth = texture2D(map, vMapUv * 0.6, 3.5).rgb * vec3(1.25, 1.16, 1.02) * (0.8 + 0.5 * texture2D(map, vMapUv * 1.7).g);
          diffuseColor.rgb = mix(diffuseColor.rgb, earth, vWorn * 0.8);
          vec3 cliff = texture2D(uRock, vec2(vGround.x + vGround.z, vGround.y * 1.2) * 0.22).rgb * 0.75;
          diffuseColor.rgb = mix(cliff, diffuseColor.rgb, smoothstep(0.76, 0.9, vSteep));`,
        );
    };
    const [ax, bx, az, bz] = solid;
    const keep: number[] = [];
    for (let j = 0; j < nz - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const [x, z] = [x0 + i * step, z0 + j * step];
        if (x < ax || x > bx || z < az || z > bz) continue;
        const at = (j * (nx - 1) + i) * 6;
        keep.push(...index.subarray(at, at + 6));
      }
    return { geometry: g, material: m, shape: [pos, new Uint32Array(keep)] as [Float32Array, Uint32Array] };
  }, [grid, worn, solid, mud, mudN, rock, quality.anisotropy]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  return (
    <>
      <mesh geometry={geometry} material={material} receiveShadow />
      <RigidBody type="fixed" colliders={false}>
        <TrimeshCollider args={shape} />
      </RigidBody>
    </>
  );
}

/** Spruce: drooping tiers of ragged branches around a trunk. */
function pineGeometry(seed: number) {
  let s = seed * 7919 + 13;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const height = 7.2;
  const tiers = 12;
  const shade = (g: BufferGeometry, f: (x: number, y: number, z: number) => [number, number, number]) => {
    const p = g.getAttribute('position');
    const c: number[] = [];
    for (let i = 0; i < p.count; i++) c.push(...f(p.getX(i), p.getY(i), p.getZ(i)));
    g.setAttribute('color', new Float32BufferAttribute(c, 3));
    g.deleteAttribute('uv');
    return g.toNonIndexed();
  };
  const parts = [shade(new CylinderGeometry(0.05, 0.19, height * 0.95, 7, 1, true).translate(0, height * 0.475, 0), () => [0.1, 0.075, 0.055])];
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1);
    const r = (1 - k) ** 0.85 * 1.9 + 0.16;
    const y = 1.1 + k * (height - 1.5);
    const n = 20;
    const g = new ConeGeometry(r, 0.55 + r * 0.42, n, 1, true);
    const p = g.getAttribute('position');
    const turn = rnd() * 6.28;
    // Long and short branches in turn give the ragged edge.
    const reach = Array.from({ length: n }, (_, i) => (i % 2 ? 0.5 + rnd() * 0.2 : 0.82 + rnd() * 0.34));
    for (let i = 0; i < p.count; i++) {
      const [x, py, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      if (py > 0) continue;
      const w = reach[(i - (n + 1)) % n];
      p.setXYZ(i, x * w, py + (w > 0.75 ? -0.14 : 0.12) * r, z * w);
    }
    g.computeVertexNormals();
    g.rotateY(turn).translate((rnd() - 0.5) * 0.1, y, (rnd() - 0.5) * 0.1);
    parts.push(
      shade(g, (x, _y, z) => {
        // Dark near the trunk, lighter at the tips.
        const b = 0.35 + 0.65 * Math.min(1, Math.hypot(x, z) / r);
        return [0.075 * b, 0.12 * b, 0.075 * b];
      }),
    );
  }
  return mergeGeometries(parts);
}

/** Conifer forest, drawn as three shapes repeated many times. */
export function Pines({ items, shadow }: { items: NonNullable<World3DSpec['pines']>; shadow: boolean }) {
  const meshes = useMemo(() => {
    const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: 2 });
    // Branches between the camera and the player thin out, so a tree never hides the view.
    material.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float nearby = smoothstep(2.6, 5.0, length(vViewPosition));
        if (nearby < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;`,
      );
    };
    const o = new Object3D();
    const tint = new Color();
    return [0, 1, 2].flatMap((kind) => {
      const geometry = pineGeometry(kind + 1);
      // Trees on the map cast shadows; the surrounding forest doesn't need to.
      return [true, false].map((solid) => {
        const list = items.filter((p, i) => i % 3 === kind && p.solid === solid);
        const m = new InstancedMesh(geometry, material, Math.max(1, list.length));
        m.count = list.length;
        list.forEach((p, i) => {
          o.position.set(...p.at);
          o.rotation.set(Math.sin(i * 3.1) * 0.04, i * 2.4, Math.cos(i * 1.7) * 0.04);
          o.scale.set(p.scale, p.scale * (0.9 + ((i * 5) % 7) * 0.05), p.scale);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
          m.setColorAt(i, tint.setScalar(0.85 + ((i * 3) % 5) * 0.12));
        });
        m.castShadow = solid && shadow;
        m.receiveShadow = solid;
        return m;
      });
    });
  }, [items, shadow]);
  useEffect(
    () => () =>
      meshes.forEach((m) => {
        m.geometry.dispose();
        m.dispose();
      }),
    [meshes],
  );
  return (
    <>
      {meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
      <RigidBody type="fixed" colliders={false}>
        {items
          .filter((p) => p.solid)
          .map((p, i) => (
            <CylinderCollider key={i} args={[1.6, 0.22 * p.scale]} position={[p.at[0], p.at[1] + 1.4, p.at[2]]} />
          ))}
      </RigidBody>
    </>
  );
}
