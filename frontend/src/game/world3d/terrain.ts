/** Uneven ground: heights on a regular grid. The mesh, the collider and `at` all use the same triangles. No three.js here. */
export interface Terrain {
  x0: number;
  z0: number;
  step: number;
  /** Points along x and z. */
  nx: number;
  nz: number;
  heights: Float32Array;
  /** Height at a place in metres, exactly on the drawn surface. */
  at: (x: number, z: number) => number;
}

export function makeTerrain(height: (x: number, z: number) => number, [x0, x1, z0, z1]: [number, number, number, number], step: number): Terrain {
  const nx = Math.round((x1 - x0) / step) + 1;
  const nz = Math.round((z1 - z0) / step) + 1;
  const heights = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) heights[j * nx + i] = height(x0 + i * step, z0 + j * step);
  const at = (x: number, z: number) => {
    const u = Math.min(nx - 1.001, Math.max(0, (x - x0) / step));
    const v = Math.min(nz - 1.001, Math.max(0, (z - z0) / step));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const [a, b] = [u - i, v - j];
    const k = j * nx + i;
    // Each cell is split from its north-east to its south-west corner.
    const [nw, ne, sw, se] = [heights[k], heights[k + 1], heights[k + nx], heights[k + nx + 1]];
    return a + b <= 1 ? nw + (ne - nw) * a + (sw - nw) * b : se + (sw - se) * (1 - a) + (ne - se) * (1 - b);
  };
  return { x0, z0, step, nx, nz, heights, at };
}

/** Triangles of the grid, two per cell, facing up. */
export function terrainIndex({ nx, nz }: Pick<Terrain, 'nx' | 'nz'>) {
  const out = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let n = 0;
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const k = j * nx + i;
      out.set([k, k + nx, k + 1, k + 1, k + nx, k + nx + 1], n);
      n += 6;
    }
  return out;
}

export function smoothstep(from: number, to: number, v: number) {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
}
