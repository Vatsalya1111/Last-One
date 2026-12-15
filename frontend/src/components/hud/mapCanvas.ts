/** Draws the mission map from engine state. Shared by the minimap and the full map. */
import { useEffect, useRef } from 'react';
import type { DisasterEngine } from '../../game/engine/DisasterEngine';
import { pNow } from '../../locales/i18n';

export const MAP_COLORS = {
  goal: '#7fc08a',
  decision: '#f0752e',
  item: '#ece8df',
  danger: '#d9453d',
  safe: '#5f7560',
  you: '#e2a33c',
};

/** Supplies and logs only appear once the player is this close (map px), so exploring still matters. */
const REVEAL_RANGE = 320;

interface View {
  w: number;
  h: number;
  /** World point at the centre of the canvas, and canvas px per world px. */
  cx: number;
  cy: number;
  scale: number;
  labels?: boolean;
}

export function drawMap(ctx: CanvasRenderingContext2D, engine: DisasterEngine, v: View) {
  const { cfg, player } = engine;
  const X = (x: number) => (x - v.cx) * v.scale + v.w / 2;
  const Y = (y: number) => (y - v.cy) * v.scale + v.h / 2;
  const rect = (r: { x: number; y: number; w: number; h: number }) => ctx.fillRect(X(r.x), Y(r.y), r.w * v.scale, r.h * v.scale);

  ctx.clearRect(0, 0, v.w, v.h);
  ctx.fillStyle = '#1b2022';
  rect({ x: 0, y: 0, w: cfg.world.w, h: cfg.world.h });

  const hy = engine.hazardY();
  if (hy !== null) {
    const a = cfg.hazard.area ?? { x: 0, y: 0, w: cfg.world.w, h: cfg.world.h };
    const flood = cfg.hazard.kind === 'flood';
    ctx.fillStyle = flood ? 'rgba(62, 124, 158, 0.75)' : 'rgba(122, 84, 48, 0.85)';
    if (flood) rect({ x: a.x, y: hy, w: a.w, h: Math.max(0, cfg.world.h - hy) });
    else rect({ x: a.x, y: a.y, w: a.w, h: Math.max(0, hy - a.y) });
  }

  ctx.fillStyle = MAP_COLORS.safe;
  for (const g of cfg.highGround) if (engine.check(g.activeWhen)) rect(g);
  for (const w of cfg.walls) {
    if (!engine.check(w.activeWhen)) continue;
    ctx.fillStyle = w.style === 'water' ? '#2f5d78' : w.style === 'building' ? '#5d6669' : '#808a8d';
    rect(w);
  }
  ctx.fillStyle = 'rgba(217, 69, 61, 0.55)';
  for (const z of cfg.dangerZones) if (engine.check(z.activeWhen)) rect(z);

  const text = (s: string, x: number, y: number, color = '#d5d2ca') => {
    ctx.font = "600 13px 'Barlow Condensed', 'Noto Sans Devanagari', sans-serif";
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(s, x, y);
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  };
  if (v.labels) {
    for (const r of [...cfg.highGround, ...cfg.walls]) {
      if (r.label && engine.check(r.activeWhen)) text(pNow(r.label), X(r.x + r.w / 2), Y(r.y + r.h / 2) + 4, '#aeb4b4');
    }
  }

  for (const o of cfg.objects) {
    if (!engine.objectActive(o) || o.kind === 'sign' || o.kind === 'cover') continue;
    if (o.hidden && Math.hypot(o.x - player.x, o.y - player.y) > REVEAL_RANGE / 2) continue;
    const x = X(o.x);
    const y = Y(o.y);
    if (o.kind === 'goal' || o.kind === 'decision') {
      const s = v.labels ? 7 : 5;
      ctx.fillStyle = MAP_COLORS[o.kind];
      ctx.beginPath();
      ctx.moveTo(x, y - s);
      ctx.lineTo(x + s, y);
      ctx.lineTo(x, y + s);
      ctx.lineTo(x - s, y);
      ctx.fill();
      if (v.labels) text(pNow(o.label), x, y - 12);
    } else if (Math.hypot(o.x - player.x, o.y - player.y) < REVEAL_RANGE) {
      ctx.fillStyle = MAP_COLORS.item;
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }
  }

  // Player arrow
  ctx.save();
  ctx.translate(X(player.x), Y(player.y));
  ctx.rotate(engine.heading);
  const s = v.labels ? 10 : 8;
  ctx.beginPath();
  ctx.moveTo(s, 0);
  ctx.lineTo(-s * 0.7, s * 0.7);
  ctx.lineTo(-s * 0.3, 0);
  ctx.lineTo(-s * 0.7, -s * 0.7);
  ctx.closePath();
  ctx.fillStyle = MAP_COLORS.you;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

/**
 * Redraws a canvas about 30 times a second straight from the engine. Position
 * and heading never pass through React, so movement causes no re-renders.
 */
export function useCanvas(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fn = useRef(draw);
  useEffect(() => {
    fn.current = draw;
  });
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const c = ref.current;
      if (!c || now - last < 33) return;
      last = now;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (!w || !h) return;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fn.current(ctx, w, h);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return ref;
}
