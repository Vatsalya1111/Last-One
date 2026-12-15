/**
 * ScenarioScene — the single Phaser scene that renders any ScenarioConfig.
 * All scenario-specific behaviour lives in data (game/disasters/*) and in the
 * DisasterEngine; this file only draws, moves the player and detects contact.
 */
import Phaser from 'phaser';
import type { DisasterEngine } from '../engine/DisasterEngine';
import type { MapObject, Wall } from '../engine/types';
import { buildTextures, rng, spriteKey, OUTFIT_COLORS } from '../systems/textures';
import { useRuntime } from '../engine/runtimeStore';
import { useGame } from '../../store/gameStore';
import { useSettings } from '../../store/settingsStore';
import { sfx } from '../../services/audio';

interface ObjView {
  def: MapObject;
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Arc;
}

interface WallView {
  def: Wall;
  body: Phaser.GameObjects.Rectangle | null;
  gfx: Phaser.GameObjects.Graphics;
  label?: Phaser.GameObjects.Text;
}

const INTERACT_RANGE = 66;

const isTyping = () => {
  const el = document.activeElement;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
};

export class ScenarioScene extends Phaser.Scene {
  private engine!: DisasterEngine;
  private player!: Phaser.Physics.Arcade.Image;
  private wallGroup!: Phaser.Physics.Arcade.StaticGroup;
  private walls: WallView[] = [];
  private objects: ObjView[] = [];
  private highGfx!: Phaser.GameObjects.Graphics;
  private dangerGfx!: Phaser.GameObjects.Graphics;
  private hazardGfx!: Phaser.GameObjects.Graphics;
  private fog?: Phaser.GameObjects.RenderTexture;
  private lightImg?: Phaser.GameObjects.Image;
  private promptText!: Phaser.GameObjects.Text;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private target: Phaser.Math.Vector2 | null = null;
  private nearest: ObjView | null = null;
  private debrisTimer = 0;
  private shakeTimer = 0;
  private waveT = 0;
  private quality: 'low' | 'medium' | 'high' = 'high';

  constructor() {
    super('scenario');
  }

  init(data: { engine: DisasterEngine }) {
    this.engine = data.engine;
    this.walls = [];
    this.objects = [];
    this.target = null;
  }

  create() {
    const cfg = this.engine.cfg;
    this.quality = useSettings.getState().graphics;
    buildTextures(this, OUTFIT_COLORS[useGame.getState().character.outfit] ?? OUTFIT_COLORS[0]);
    this.physics.world.setBounds(0, 0, cfg.world.w, cfg.world.h);
    this.cameras.main.setBounds(0, 0, cfg.world.w, cfg.world.h);
    this.cameras.main.setBackgroundColor(cfg.theme.ground);

    this.drawGround();
    this.dangerGfx = this.add.graphics().setDepth(5);
    this.hazardGfx = this.add.graphics().setDepth(10);
    this.highGfx = this.add.graphics().setDepth(15);
    this.wallGroup = this.physics.add.staticGroup();
    for (const w of cfg.walls) this.walls.push({ def: w, body: null, gfx: this.add.graphics().setDepth(20) });
    for (const o of cfg.objects) this.addObject(o);
    this.drawDangerZones();
    this.createDangerFx();

    this.player = this.physics.add.image(cfg.spawn.x, cfg.spawn.y, 'player').setDepth(30);
    this.player.setCollideWorldBounds(true);
    (this.player.body as Phaser.Physics.Arcade.Body).setCircle(13, 7, 7);
    this.physics.add.collider(this.player, this.wallGroup);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.fadeIn(600, 0, 0, 0);

    this.promptText = this.add
      .text(0, 0, '', {
        fontFamily: 'Barlow Condensed, sans-serif',
        fontSize: '15px',
        color: '#e0faff',
        backgroundColor: 'rgba(3,10,14,0.85)',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5, 1)
      .setDepth(60)
      .setVisible(false);

    this.setupWeather();
    this.setupFog();
    this.syncWorld();

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,SPACE,SHIFT', false) as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown-E', () => this.tryInteract());
    kb.on('keydown-SPACE', () => this.tryInteract());

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.engine.paused) return;
      const wx = p.worldX;
      const wy = p.worldY;
      const tapped = this.objects.find(
        (o) => o.sprite.visible && Math.hypot(o.def.x - wx, o.def.y - wy) < 34,
      );
      if (tapped && Math.hypot(tapped.def.x - this.player.x, tapped.def.y - this.player.y) < INTERACT_RANGE + 10) {
        this.engine.interact(tapped.def);
        return;
      }
      this.target = new Phaser.Math.Vector2(wx, wy);
    });

    this.engine.on('world', () => this.syncWorld());
    this.engine.on('teleport', (pos) => {
      const { x, y } = pos as { x: number; y: number };
      this.cameras.main.flash(250, 200, 230, 255);
      this.player.setPosition(x, y);
      this.target = null;
      sfx('whoosh');
    });
    this.engine.on('shake', (p) => {
      const { seconds, intensity } = p as { seconds: number; intensity: number };
      this.cameras.main.shake(seconds * 1000, this.quality === 'low' ? intensity / 2 : intensity);
    });
    this.engine.on('complete', () => this.cameras.main.fadeOut(900, 0, 0, 0));
    this.engine.on('fail', () => {
      this.cameras.main.shake(400, 0.01);
      this.player.setTint(0xff4444);
    });

    this.scale.on('resize', () => this.setupFog());
    this.engine.run([{ type: 'orion', text: cfg.intro }]);
  }

  // ---------------------------------------------------------------- drawing
  private drawGround() {
    const { w, h } = this.engine.cfg.world;
    const th = this.engine.cfg.theme;
    const r = rng(w * 7 + h);
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(th.ground).fillRect(0, 0, w, h);
    const patches = this.quality === 'low' ? 160 : 420;
    for (let i = 0; i < patches; i++) {
      g.fillStyle(th.groundAlt, 0.25 + r() * 0.35);
      const x = r() * w;
      const y = r() * h;
      if (th.id === 'station' || th.id === 'facility') g.fillRect(x, y, 6 + r() * 30, 2 + r() * 6);
      else g.fillEllipse(x, y, 10 + r() * 70, 6 + r() * 36);
    }
    if (th.id === 'station' || th.id === 'facility') {
      g.lineStyle(1, th.groundAlt, 0.35);
      for (let x = 0; x < w; x += 48) g.lineBetween(x, 0, x, h);
      for (let y = 0; y < h; y += 48) g.lineBetween(0, y, w, y);
    }
    if (th.id === 'flood') {
      // Cracked asphalt roads
      g.fillStyle(0x1c2227, 1).fillRect(0, h * 0.62, w, 90).fillRect(w * 0.47, 0, 80, h);
      g.lineStyle(2, 0xd6c26a, 0.5);
      for (let x = 0; x < w; x += 60) g.lineBetween(x, h * 0.62 + 45, x + 30, h * 0.62 + 45);
    }
    if (th.id === 'crash') {
      for (let i = 0; i < 26; i++) {
        g.fillStyle(0x000000, 0.35).fillEllipse(r() * w, r() * h, 40 + r() * 120, 20 + r() * 60);
      }
    }
    if (th.id === 'mountain') {
      g.lineStyle(2, 0x000000, 0.12);
      for (let i = 0; i < 40; i++) {
        const y = r() * h;
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 0; x <= w; x += 80) g.lineTo(x, y + Math.sin(x / 140 + i) * 22);
        g.strokePath();
      }
    }
    const key = `ground_${this.engine.cfg.id}`;
    if (this.textures.exists(key)) this.textures.remove(key);
    g.generateTexture(key, w, h);
    g.destroy();
    this.add.image(0, 0, key).setOrigin(0).setDepth(0);
  }

  private drawWall(v: WallView) {
    const { x, y, w, h, style = 'building' } = v.def;
    const g = v.gfx;
    g.clear();
    switch (style) {
      case 'building': {
        g.fillStyle(0x000000, 0.4).fillRect(x + 8, y + 8, w, h);
        g.fillStyle(0x2a3038).fillRect(x, y, w, h);
        g.fillStyle(0x363d47).fillRect(x + 6, y + 6, w - 12, h - 12);
        g.lineStyle(2, 0x1a1f25).strokeRect(x, y, w, h);
        g.fillStyle(0x0b1117, 0.8);
        for (let wx = x + 14; wx < x + w - 14; wx += 26) for (let wy = y + 14; wy < y + h - 14; wy += 26) g.fillRect(wx, wy, 10, 8);
        break;
      }
      case 'wall':
        g.fillStyle(0x4b5563).fillRect(x, y, w, h);
        g.fillStyle(0x6b7280).fillRect(x, y, w, Math.min(4, h));
        break;
      case 'glass':
        g.fillStyle(0x67e8f9, 0.35).fillRect(x, y, w, h);
        g.lineStyle(1, 0xa5f3fc, 0.8).strokeRect(x, y, w, h);
        break;
      case 'fence':
        g.fillStyle(0x78716c).fillRect(x, y, w, h);
        g.lineStyle(1, 0xd6d3d1, 0.6);
        for (let i = x; i < x + w; i += 8) g.lineBetween(i, y, i + 6, y + h);
        break;
      case 'rubble': {
        const r = rng(x * 3 + y);
        g.fillStyle(0x3f3f46).fillRect(x, y, w, h);
        for (let i = 0; i < (w * h) / 300; i++) {
          g.fillStyle([0x52525b, 0x71717a, 0x27272a][Math.floor(r() * 3)]);
          const cx = x + r() * w;
          const cy = y + r() * h;
          g.fillTriangle(cx - 8, cy + 6, cx, cy - 8, cx + 9, cy + 5);
        }
        break;
      }
      case 'cliff':
        g.fillStyle(0x292524).fillRect(x, y, w, h);
        g.fillStyle(0x44403c, 0.8).fillRect(x, y, w, 6);
        g.lineStyle(1, 0x0c0a09, 0.6);
        for (let i = 0; i < w; i += 22) g.lineBetween(x + i, y, x + i + 10, y + h);
        break;
      case 'water':
        g.fillStyle(0x1e4f7a, 0.95).fillRect(x, y, w, h);
        g.lineStyle(1, 0x7dd3fc, 0.3);
        for (let i = y + 8; i < y + h; i += 14) g.lineBetween(x, i, x + w, i + 4);
        break;
    }
    if (v.def.label && !v.label) {
      v.label = this.add
        .text(x + w / 2, y + h / 2, '', { fontFamily: 'Barlow Condensed, sans-serif', fontSize: '13px', color: '#9fb3c4' })
        .setOrigin(0.5)
        .setDepth(21)
        .setAlpha(0.85);
    }
  }

  private drawHighGround() {
    const g = this.highGfx;
    g.clear();
    for (const hg of this.engine.cfg.highGround) {
      if (!this.engine.check(hg.activeWhen)) continue;
      g.fillStyle(0x000000, 0.45).fillRect(hg.x + 6, hg.y + 10, hg.w, hg.h);
      const color = this.engine.cfg.theme.id === 'mountain' ? 0x4b5d3f : this.engine.cfg.theme.id === 'flood' ? 0x3f4a3a : 0x3a424c;
      g.fillStyle(color).fillRect(hg.x, hg.y, hg.w, hg.h);
      g.lineStyle(2, 0x9ae6b4, 0.25).strokeRect(hg.x, hg.y, hg.w, hg.h);
    }
  }

  private drawDangerZones() {
    const g = this.dangerGfx;
    g.clear();
    for (const z of this.engine.cfg.dangerZones) {
      if (!this.engine.check(z.activeWhen)) continue;
      const color = { fire: 0xf97316, wire: 0xfacc15, crack: 0x0a0a0a, mud: 0x6b4423, glass: 0x67e8f9 }[z.kind];
      g.fillStyle(color, z.kind === 'crack' ? 0.7 : 0.28).fillRect(z.x, z.y, z.w, z.h);
      g.lineStyle(2, color, 0.8).strokeRect(z.x, z.y, z.w, z.h);
    }
  }

  private createDangerFx() {
    for (const z of this.engine.cfg.dangerZones) {
      if (z.kind === 'fire' && this.quality !== 'low') {
        this.add.particles(z.x + z.w / 2, z.y + z.h / 2, 'spark', {
          x: { min: -z.w / 2, max: z.w / 2 },
          y: { min: -z.h / 2, max: z.h / 2 },
          lifespan: 700,
          speedY: { min: -60, max: -20 },
          scale: { start: 1, end: 0 },
          tint: [0xf97316, 0xfacc15, 0xef4444],
          frequency: this.quality === 'high' ? 40 : 90,
          blendMode: 'ADD',
        }).setDepth(26);
      }
      if (z.kind === 'wire' && this.quality !== 'low') {
        this.add.particles(z.x + z.w / 2, z.y + z.h / 2, 'spark', {
          x: { min: -z.w / 2, max: z.w / 2 },
          lifespan: 300,
          speed: { min: 40, max: 120 },
          scale: { start: 0.6, end: 0 },
          tint: 0xfef08a,
          frequency: 160,
          blendMode: 'ADD',
        }).setDepth(26);
      }
    }
  }

  private addObject(o: MapObject) {
    const sprite = this.add.image(o.x, o.y, spriteKey(o.sprite)).setDepth(25);
    const color =
      o.kind === 'goal' ? 0x22c55e : o.kind === 'decision' ? 0xf97316 : o.kind === 'log' ? 0xa78bfa : o.kind === 'cover' ? 0x38bdf8 : 0x22d3ee;
    const glow = this.add.circle(o.x, o.y, 26, color, 0.18).setDepth(24).setStrokeStyle(2, color, 0.7);
    this.tweens.add({ targets: glow, scale: { from: 0.85, to: 1.25 }, alpha: { from: 0.9, to: 0.3 }, duration: 1100, yoyo: true, repeat: -1 });
    this.objects.push({ def: o, sprite, glow });
  }

  private syncWorld() {
    const lang = useSettings.getState().language;
    for (const v of this.walls) {
      const active = this.engine.check(v.def.activeWhen);
      if (active && !v.body) {
        const r = this.add.rectangle(v.def.x + v.def.w / 2, v.def.y + v.def.h / 2, v.def.w, v.def.h);
        r.setVisible(false);
        this.wallGroup.add(r);
        v.body = r;
        this.drawWall(v);
      } else if (!active && v.body) {
        this.wallGroup.remove(v.body, true, true);
        v.body = null;
        v.gfx.clear();
        v.label?.setVisible(false);
      }
      if (v.label) v.label.setText(v.def.label ? v.def.label[lang] : '').setVisible(active);
    }
    for (const o of this.objects) {
      const active = this.engine.objectActive(o.def);
      o.sprite.setVisible(active);
      o.glow.setVisible(active && o.def.kind !== 'cover');
      // Logs that were read glow dimmer.
      if (o.def.kind === 'log' && useGame.getState().progress.discoveries.includes(o.def.logId ?? '')) o.glow.setFillStyle(0x6b7280, 0.1);
    }
    this.drawHighGround();
    this.drawDangerZones();
  }

  private setupWeather() {
    const th = this.engine.cfg.theme;
    if (!th.rain || this.quality === 'low') return;
    const cam = this.cameras.main;
    this.add
      .particles(0, -20, 'raindrop', {
        x: { min: -100, max: cam.width + 200 },
        lifespan: 900,
        speedY: { min: 700, max: 900 },
        speedX: { min: -140, max: -100 },
        rotate: 8,
        quantity: this.quality === 'high' ? 6 : 3,
        frequency: 16,
        alpha: { start: 0.55, end: 0.1 },
      })
      .setScrollFactor(0)
      .setDepth(40);
  }

  private setupFog() {
    const th = this.engine.cfg.theme;
    if (th.fog <= 0) return;
    const cam = this.cameras.main;
    this.fog?.destroy();
    this.fog = this.add.renderTexture(0, 0, cam.width, cam.height).setOrigin(0).setScrollFactor(0).setDepth(50);
    if (!this.lightImg) this.lightImg = this.make.image({ key: 'light', add: false });
  }

  // ------------------------------------------------------------------ loop
  private tryInteract() {
    if (isTyping() || this.engine.paused || !this.nearest) return;
    this.engine.interact(this.nearest.def);
  }

  update(_t: number, deltaMs: number) {
    const dt = Math.min(deltaMs / 1000, 0.05);
    const engine = this.engine;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    let vx = 0;
    let vy = 0;
    const frozen = engine.paused || engine.holding;

    if (!frozen && !isTyping()) {
      const k = this.keys;
      if (k.A.isDown || k.LEFT.isDown) vx -= 1;
      if (k.D.isDown || k.RIGHT.isDown) vx += 1;
      if (k.W.isDown || k.UP.isDown) vy -= 1;
      if (k.S.isDown || k.DOWN.isDown) vy += 1;
      if (vx || vy) this.target = null;
      else if (this.target) {
        const dx = this.target.x - this.player.x;
        const dy = this.target.y - this.player.y;
        if (Math.hypot(dx, dy) < 8) this.target = null;
        else {
          vx = dx;
          vy = dy;
        }
      }
    }
    const len = Math.hypot(vx, vy);
    const sprinting = len > 0 && this.keys.SHIFT.isDown && engine.canSprint;
    if (len > 0) {
      const p = useGame.getState().progress;
      let speed = sprinting ? 265 : 175;
      if (engine.encumbered) speed *= 0.8;
      const depth = engine.hazardDepth(this.player.x, this.player.y);
      if (depth > 0) speed *= engine.cfg.hazard.kind === 'landslide' ? 0.45 : 0.55;
      if (p.energy < 15) speed *= 0.7;
      if (engine.shaking && !engine.inCover) speed *= 0.6;
      body.setVelocity((vx / len) * speed, (vy / len) * speed);
      this.player.setRotation(Math.atan2(vy, vx));
      // Stuck against a wall while tap-moving: drop the target.
      if (this.target && body.blocked.none === false) this.target = null;
    } else {
      body.setVelocity(0, 0);
    }

    engine.update(dt, this.player.x, this.player.y, len > 0, sprinting);

    this.renderHazard(dt);
    this.updateDebris(dt);
    this.updatePrompt();
    this.renderFog();
  }

  private renderHazard(dt: number) {
    const engine = this.engine;
    const g = this.hazardGfx;
    const y = engine.hazardY();
    const { w, h } = engine.cfg.world;
    this.waveT += dt;
    g.clear();
    if (y === null) return;
    const area = engine.cfg.hazard.area ?? { x: 0, y: 0, w, h };
    if (engine.cfg.hazard.kind === 'flood') {
      g.fillStyle(0x1d4e78, 0.62);
      g.beginPath();
      g.moveTo(area.x, h);
      for (let x = area.x; x <= area.x + area.w; x += 30) g.lineTo(x, y + Math.sin(x / 50 + this.waveT * 2.2) * 5);
      g.lineTo(area.x + area.w, h);
      g.closePath();
      g.fillPath();
      g.lineStyle(2, 0xbae6fd, 0.55);
      g.beginPath();
      for (let x = area.x; x <= area.x + area.w; x += 30) {
        const yy = y + Math.sin(x / 50 + this.waveT * 2.2) * 5;
        if (x === area.x) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
      g.strokePath();
      // streaks showing current
      g.lineStyle(1, 0x93c5fd, 0.25);
      for (let i = 0; i < 18; i++) {
        const sy = y + 30 + ((i * 97 + this.waveT * 40) % Math.max(40, h - y));
        const sx = area.x + ((i * 233 + this.waveT * 120) % area.w);
        g.lineBetween(sx, sy, sx + 40, sy);
      }
    } else if (engine.cfg.hazard.kind === 'landslide') {
      g.fillStyle(0x5b3a1e, 0.9);
      g.beginPath();
      g.moveTo(area.x, area.y);
      for (let x = area.x; x <= area.x + area.w; x += 24)
        g.lineTo(x, y + Math.sin(x / 37 + this.waveT * 1.4) * 10 + Math.sin(x / 13) * 4);
      g.lineTo(area.x + area.w, area.y);
      g.closePath();
      g.fillPath();
      g.fillStyle(0x3b2410, 0.8);
      for (let i = 0; i < 30; i++) {
        const rx = area.x + ((i * 131) % area.w);
        const ry = area.y + ((i * 71 + this.waveT * 30) % Math.max(30, y - area.y));
        g.fillCircle(rx, ry, 4 + (i % 4) * 2);
      }
    }
  }

  private updateDebris(dt: number) {
    const engine = this.engine;
    const h = engine.cfg.hazard;
    if (engine.paused || !h.debrisRate) return;
    const active = h.kind === 'quake' ? engine.shaking : engine.hazardActive;
    if (!active) return;
    if (engine.shaking) {
      this.shakeTimer -= dt;
      if (this.shakeTimer <= 0) {
        this.shakeTimer = 0.5;
        this.cameras.main.shake(500, this.quality === 'low' ? engine.shakeIntensity / 2 : engine.shakeIntensity);
      }
    }
    this.debrisTimer -= dt;
    if (this.debrisTimer > 0) return;
    this.debrisTimer = 1 / h.debrisRate;
    const area = h.debrisArea;
    const x = this.player.x + Phaser.Math.Between(-150, 150);
    const y = this.player.y + Phaser.Math.Between(-130, 130);
    if (area && (x < area.x || x > area.x + area.w || y < area.y || y > area.y + area.h)) return;
    this.spawnDebris(x, y);
  }

  private spawnDebris(x: number, y: number) {
    const warn = this.add.circle(x, y, 30, 0xef4444, 0.18).setStrokeStyle(2, 0xef4444, 0.9).setDepth(34);
    this.tweens.add({ targets: warn, scale: { from: 1.4, to: 0.8 }, duration: 1000 });
    const rock = this.add.image(x, y - 260, 'rock').setDepth(36).setScale(1.2);
    this.tweens.add({
      targets: rock,
      y,
      duration: 1000,
      ease: 'Quad.easeIn',
      onComplete: () => {
        warn.destroy();
        const hit = this.engine.debrisImpact(x, y);
        if (hit) this.cameras.main.shake(150, 0.01);
        this.tweens.add({ targets: rock, alpha: 0, duration: 2500, delay: 1500, onComplete: () => rock.destroy() });
        rock.setDepth(26).setScale(0.9);
        if (this.quality !== 'low') {
          const dust = this.add.particles(x, y, 'spark', {
            lifespan: 400,
            speed: { min: 30, max: 110 },
            scale: { start: 0.8, end: 0 },
            tint: 0xa8a29e,
            quantity: 10,
            emitting: false,
          }).setDepth(35);
          dust.explode(10);
          this.time.delayedCall(600, () => dust.destroy());
        }
      },
    });
  }

  private updatePrompt() {
    let best: ObjView | null = null;
    let bestD = INTERACT_RANGE;
    for (const o of this.objects) {
      if (!o.sprite.visible || o.def.kind === 'cover') continue;
      if (o.def.kind === 'goal' && o.def.auto) continue;
      const d = Math.hypot(o.def.x - this.player.x, o.def.y - this.player.y);
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    }
    const prev = this.nearest;
    this.nearest = best;
    const rt = useRuntime.getState();
    if (best) {
      const locked = !this.engine.check(best.def.requires);
      // The HUD prompt carries the full text; this only marks which object it means.
      this.promptText
        .setText(locked ? '🔒' : 'E')
        .setPosition(best.def.x, best.def.y - 30)
        .setVisible(!this.engine.paused);
      if (prev !== best || rt.prompt?.locked !== locked) rt.set({ prompt: { id: best.def.id, kind: best.def.kind, label: best.def.label, locked } });
    } else {
      this.promptText.setVisible(false);
      if (rt.prompt) rt.set({ prompt: null });
    }
  }

  private renderFog() {
    if (!this.fog || !this.lightImg) return;
    const cam = this.cameras.main;
    const th = this.engine.cfg.theme;
    const radius = { dark: 190, light: 300, flare: 620 }[this.engine.vision];
    this.fog.clear();
    this.fog.fill(0x02050a, Math.min(0.92, th.fog));
    this.lightImg.setScale((radius * 2) / 512);
    this.fog.erase(this.lightImg, this.player.x - cam.scrollX, this.player.y - cam.scrollY);
  }

  /** Called by the React wrapper when the language changes (labels). */
  refreshLabels() {
    this.syncWorld();
  }
}
