import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

export function random(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Hull plating drawn once on a canvas: panel seams, rivets, patches of newer plates, streaks of wear. */
export function plating(kind: 'colour' | 'bump') {
  const N = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  const rnd = random(77);
  g.fillStyle = kind === 'colour' ? '#b9bcbb' : '#808080';
  g.fillRect(0, 0, N, N);
  for (let y = 0; y < N; ) {
    const h = 48 + Math.floor(rnd() * 4) * 24;
    for (let x = 0; x < N; ) {
      const w = 56 + Math.floor(rnd() * 5) * 36;
      const v = rnd();
      const depth = rnd();
      if (kind === 'colour') {
        g.fillStyle = v < 0.05 ? '#858a89' : v < 0.2 ? '#abaeac' : v > 0.95 ? '#cbc9c1' : `rgba(90,96,98,${0.05 + rnd() * 0.12})`;
        g.fillRect(x, y, w, h);
        g.strokeStyle = 'rgba(40,44,46,0.55)';
      } else {
        g.fillStyle = `rgb(${[0, 1, 2].map(() => 118 + Math.round(depth * 22)).join()})`;
        g.fillRect(x, y, w, h);
        g.strokeStyle = '#2c2c2c';
      }
      g.lineWidth = 2;
      g.strokeRect(x + 0.5, y + 0.5, w, h);
      g.fillStyle = kind === 'colour' ? 'rgba(50,54,56,0.5)' : '#c8c8c8';
      for (let i = 8; i < w; i += 12) for (const yy of [y + 5, y + h - 6]) g.fillRect(x + i, yy, 2, 2);
      x += w;
    }
    y += h;
  }
  if (kind === 'colour')
    for (let i = 0; i < 160; i++) {
      const [x, y, l] = [rnd() * N, rnd() * N, 30 + rnd() * 180];
      const s = g.createLinearGradient(x, y, x, y + l);
      s.addColorStop(0, `rgba(52,46,40,${0.1 + rnd() * 0.2})`);
      s.addColorStop(1, 'rgba(52,46,40,0)');
      g.fillStyle = s;
      g.fillRect(x, y, 2 + rnd() * 7, l);
    }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  if (kind === 'colour') t.colorSpace = SRGBColorSpace;
  return t;
}

