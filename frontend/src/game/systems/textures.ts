/**
 * Procedural textures: every sprite in the game is drawn with Phaser Graphics
 * at boot and baked into a texture — no image downloads, tiny bundle.
 */
import Phaser from 'phaser';
import type { Sprite } from '../engine/types';

type G = Phaser.GameObjects.Graphics;

const SPRITES: Record<Sprite, { w: number; h: number; draw: (g: G) => void }> = {
  crate: {
    w: 34, h: 34,
    draw: (g) => {
      g.fillStyle(0x6b4f2a).fillRect(1, 1, 32, 32);
      g.lineStyle(2, 0x3b2a14).strokeRect(2, 2, 30, 30);
      g.lineBetween(2, 2, 32, 32).lineBetween(32, 2, 2, 32);
    },
  },
  locker: {
    w: 30, h: 44,
    draw: (g) => {
      g.fillStyle(0x4b5563).fillRect(0, 0, 30, 44);
      g.fillStyle(0x374151).fillRect(3, 3, 11, 38).fillRect(16, 3, 11, 38);
      g.fillStyle(0xef4444).fillRect(11, 18, 8, 8);
      g.fillStyle(0xffffff).fillRect(14, 19, 2, 6).fillRect(12, 21, 6, 2);
    },
  },
  debris: {
    w: 40, h: 30,
    draw: (g) => {
      g.fillStyle(0x52525b).fillTriangle(0, 30, 18, 4, 30, 30);
      g.fillStyle(0x3f3f46).fillTriangle(14, 30, 30, 10, 40, 30);
      g.fillStyle(0x71717a).fillRect(6, 22, 26, 4);
    },
  },
  console: {
    w: 46, h: 32,
    draw: (g) => {
      g.fillStyle(0x1e293b).fillRoundedRect(0, 4, 46, 28, 4);
      g.fillStyle(0x0ea5e9, 0.9).fillRect(6, 8, 34, 12);
      g.fillStyle(0x22d3ee).fillRect(8, 10, 12, 2).fillRect(8, 14, 20, 2);
      g.fillStyle(0xf97316).fillCircle(10, 26, 2).fillCircle(18, 26, 2);
      g.fillStyle(0x22c55e).fillCircle(26, 26, 2);
    },
  },
  terminal: {
    w: 32, h: 36,
    draw: (g) => {
      g.fillStyle(0x111827).fillRect(0, 0, 32, 36);
      g.fillStyle(0x10b981, 0.85).fillRect(4, 4, 24, 18);
      g.fillStyle(0x064e3b).fillRect(6, 7, 16, 2).fillRect(6, 11, 12, 2).fillRect(6, 15, 18, 2);
      g.fillStyle(0x374151).fillRect(4, 26, 24, 6);
    },
  },
  datapad: {
    w: 20, h: 26,
    draw: (g) => {
      g.fillStyle(0x0f172a).fillRoundedRect(0, 0, 20, 26, 3);
      g.fillStyle(0x38bdf8).fillRect(3, 3, 14, 17);
      g.fillStyle(0x0c4a6e).fillRect(5, 6, 10, 1.5).fillRect(5, 10, 8, 1.5).fillRect(5, 14, 10, 1.5);
    },
  },
  pickup: {
    w: 24, h: 24,
    draw: (g) => {
      g.fillStyle(0x0f766e).fillRoundedRect(0, 4, 24, 18, 3);
      g.fillStyle(0x99f6e4).fillRect(4, 0, 16, 6);
      g.fillStyle(0xffffff).fillRect(10, 9, 4, 10).fillRect(7, 12, 10, 4);
    },
  },
  car: {
    w: 76, h: 40,
    draw: (g) => {
      g.fillStyle(0xf8fafc).fillRoundedRect(0, 0, 76, 40, 8);
      g.fillStyle(0xdc2626).fillRect(0, 16, 76, 8);
      g.fillStyle(0x1e3a5f).fillRect(48, 5, 20, 30);
      g.fillStyle(0x2563eb).fillRect(30, 2, 8, 6);
      g.fillStyle(0xef4444).fillRect(30, 32, 8, 6);
    },
  },
  door: {
    w: 40, h: 16,
    draw: (g) => {
      g.fillStyle(0x334155).fillRect(0, 0, 40, 16);
      g.fillStyle(0xfbbf24).fillRect(0, 6, 40, 4);
      g.fillStyle(0x0f172a).fillRect(18, 0, 4, 16);
    },
  },
  ladder: {
    w: 22, h: 46,
    draw: (g) => {
      g.fillStyle(0x9ca3af).fillRect(0, 0, 3, 46).fillRect(19, 0, 3, 46);
      for (let y = 4; y < 46; y += 8) g.fillRect(0, y, 22, 3);
    },
  },
  gate: {
    w: 60, h: 14,
    draw: (g) => {
      g.fillStyle(0x78716c).fillRect(0, 0, 60, 14);
      g.fillStyle(0xfacc15);
      for (let x = 0; x < 60; x += 12) g.fillTriangle(x, 14, x + 6, 0, x + 12, 14);
    },
  },
  desk: {
    w: 56, h: 34,
    draw: (g) => {
      g.fillStyle(0x7c5a35).fillRect(0, 0, 56, 34);
      g.lineStyle(2, 0x4a341c).strokeRect(1, 1, 54, 32);
      g.fillStyle(0x4a341c).fillRect(3, 3, 6, 6).fillRect(47, 3, 6, 6).fillRect(3, 25, 6, 6).fillRect(47, 25, 6, 6);
    },
  },
  shelf: {
    w: 60, h: 20,
    draw: (g) => {
      g.fillStyle(0x57534e).fillRect(0, 0, 60, 20);
      g.fillStyle(0xa8a29e).fillRect(4, 3, 10, 14).fillRect(18, 3, 8, 14).fillRect(30, 3, 12, 14).fillRect(46, 3, 10, 14);
    },
  },
  bridge: {
    w: 60, h: 120,
    draw: (g) => {
      g.fillStyle(0x78350f).fillRect(8, 0, 44, 120);
      g.fillStyle(0x451a03);
      for (let y = 0; y < 120; y += 10) g.fillRect(8, y, 44, 3);
      g.fillStyle(0xa8a29e).fillRect(4, 0, 4, 120).fillRect(52, 0, 4, 120);
      g.fillStyle(0x0b1117).fillRect(20, 52, 22, 18);
    },
  },
  beacon: {
    w: 36, h: 36,
    draw: (g) => {
      g.fillStyle(0x22c55e, 0.25).fillCircle(18, 18, 18);
      g.fillStyle(0x22c55e).fillCircle(18, 18, 9);
      g.fillStyle(0xdcfce7).fillCircle(18, 18, 4);
    },
  },
  bench: {
    w: 58, h: 30,
    draw: (g) => {
      g.fillStyle(0x475569).fillRect(0, 0, 58, 30);
      g.fillStyle(0x94a3b8).fillRect(4, 4, 18, 10);
      g.fillStyle(0xf59e0b).fillRect(28, 6, 6, 18);
      g.fillStyle(0x22d3ee).fillCircle(46, 15, 6);
    },
  },
  hatch: {
    w: 40, h: 40,
    draw: (g) => {
      g.fillStyle(0x27272a).fillCircle(20, 20, 20);
      g.lineStyle(3, 0xfacc15).strokeCircle(20, 20, 16);
      g.fillStyle(0x52525b).fillRect(8, 18, 24, 4);
    },
  },
  cave: {
    w: 70, h: 46,
    draw: (g) => {
      g.fillStyle(0x44403c).fillEllipse(35, 23, 70, 46);
      g.fillStyle(0x0c0a09).fillEllipse(35, 28, 44, 30);
    },
  },
  person: {
    w: 40, h: 24,
    draw: (g) => {
      g.fillStyle(0x8a2a22, 0.8).fillEllipse(22, 15, 30, 14);
      g.fillStyle(0x3f6ea8).fillRoundedRect(10, 7, 24, 11, 5);
      g.fillStyle(0xc98f6b).fillCircle(7, 12, 5);
      g.fillStyle(0x6b7280).fillRect(17, 2, 5, 21);
    },
  },
  breach: {
    w: 46, h: 22,
    draw: (g) => {
      g.fillStyle(0x05070a).fillTriangle(2, 20, 12, 3, 24, 20).fillTriangle(18, 20, 32, 2, 44, 20);
      g.lineStyle(2, 0x9aa4ad).lineBetween(2, 20, 12, 3).lineBetween(12, 3, 22, 16).lineBetween(22, 16, 32, 2).lineBetween(32, 2, 44, 20);
    },
  },
  core: {
    w: 90, h: 90,
    draw: (g) => {
      g.fillStyle(0x7f1d1d, 0.35).fillCircle(45, 45, 45);
      g.lineStyle(3, 0xef4444).strokeCircle(45, 45, 34);
      g.fillStyle(0xef4444).fillCircle(45, 45, 16);
      g.fillStyle(0xfee2e2).fillCircle(45, 45, 6);
    },
  },
};

export function spriteKey(s: Sprite) {
  return `spr_${s}`;
}

export function buildTextures(scene: Phaser.Scene, outfitColor: number) {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  for (const [name, def] of Object.entries(SPRITES)) {
    const key = spriteKey(name as Sprite);
    if (scene.textures.exists(key)) continue;
    g.clear();
    def.draw(g);
    g.generateTexture(key, def.w, def.h);
  }

  // Player: top-down survivor facing right (rotated at runtime).
  if (scene.textures.exists('player')) scene.textures.remove('player');
  g.clear();
  g.fillStyle(0x000000, 0.35).fillEllipse(20, 22, 30, 20);
  g.fillStyle(0x1f2937).fillRoundedRect(6, 6, 12, 28, 5); // backpack
  g.fillStyle(outfitColor).fillEllipse(20, 20, 22, 30); // body
  g.fillStyle(0xf1c7a0).fillCircle(24, 20, 7); // head
  g.fillStyle(0x22d3ee).fillRect(29, 17, 4, 6); // visor / headlamp
  g.generateTexture('player', 40, 40);

  if (!scene.textures.exists('raindrop')) {
    g.clear();
    g.fillStyle(0xbfdbfe, 0.6).fillRect(0, 0, 2, 14);
    g.generateTexture('raindrop', 2, 14);
  }
  if (!scene.textures.exists('spark')) {
    g.clear();
    g.fillStyle(0xffffff).fillCircle(3, 3, 3);
    g.generateTexture('spark', 6, 6);
  }
  if (!scene.textures.exists('rock')) {
    g.clear();
    g.fillStyle(0x57534e).fillCircle(12, 12, 12);
    g.fillStyle(0x78716c).fillCircle(9, 9, 6);
    g.generateTexture('rock', 24, 24);
  }
  g.destroy();

  // Soft radial light used to cut holes in the darkness layer.
  if (!scene.textures.exists('light')) {
    const size = 512;
    const tex = scene.textures.createCanvas('light', size, size)!;
    const ctx = tex.getContext();
    const grd = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.55, 'rgba(255,255,255,0.85)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, size, size);
    tex.refresh();
  }
}

/** Deterministic PRNG so the procedural ground looks the same every visit. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const OUTFIT_COLORS = [0x3f5f80, 0x5b673f, 0xb5582c, 0xc7c5bb];
