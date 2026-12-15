import { describe, expect, it } from 'vitest';
import { stepStamina } from '../engine/stamina';
import { BODY, GRAVITY, JUMP_SPEED, SPEED, approach, locomotionClip, moveDirection, pickGait, turnTowards, type Keys } from '../world3d/motion';
import { QUALITY, adapt, type Adaptive } from '../world3d/quality';
import { BEAM, BOXES, CRATES, PROPS, ROOF, SPAWN, type Box } from '../world3d/level';
import en from '../../locales/en';
import hi from '../../locales/hi';

/** Only the file names are used; nothing is loaded. */
const assets = import.meta.glob('/public/assets3d/**/*.{glb,hdr,webp}');

const keys = (k: Partial<Keys>): Keys => ({ forward: false, back: false, left: false, right: false, sprint: false, ...k });
const close = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 5));

describe('3D movement rules', () => {
  it('moves relative to the camera', () => {
    close(moveDirection(keys({ forward: true }), 0), [0, -1]);
    close(moveDirection(keys({ right: true }), 0), [1, 0]);
    // Camera turned a quarter to the left looks along -X.
    close(moveDirection(keys({ forward: true }), Math.PI / 2), [-1, 0]);
    close(moveDirection(keys({ right: true }), Math.PI / 2), [0, -1]);
  });
  it('is not faster diagonally, and opposite keys cancel', () => {
    expect(Math.hypot(...moveDirection(keys({ forward: true, right: true }), 0.7))).toBeCloseTo(1);
    expect(moveDirection(keys({ left: true, right: true }), 1)).toEqual([0, 0]);
  });
  it('picks the gait', () => {
    const o = { moving: true, sprint: true, walk: false, crouched: false, canSprint: true };
    expect(pickGait(o)).toBe('sprint');
    expect(pickGait({ ...o, canSprint: false })).toBe('run');
    expect(pickGait({ ...o, crouched: true })).toBe('crouch');
    expect(pickGait({ ...o, sprint: false, walk: true })).toBe('walk');
  });
  it('chooses clips from the real speed', () => {
    expect(locomotionClip(0, false, false, false)).toBe('idle');
    for (const g of ['walk', 'run', 'sprint'] as const) expect(locomotionClip(SPEED[g], false, false, false)).toBe(g);
    expect(locomotionClip(SPEED.crouch, true, false, false)).toBe('crouchWalk');
    expect(locomotionClip(5, false, true, true)).toBe('jump');
    expect(locomotionClip(5, false, true, false)).toBe('fall');
  });
  it('turns the short way and never overshoots', () => {
    expect(turnTowards(3, -3, 10, 0.05)).toBeGreaterThan(3);
    expect(turnTowards(0, 1, 100, 1)).toBeCloseTo(1);
    expect(approach(0, 1, 5)).toBe(1);
    expect(approach(2, 1, 0.25)).toBe(1.75);
  });
});

describe('shared stamina rule', () => {
  it('lasts five seconds, then needs to recover to 25', () => {
    let s = { stamina: 100, exhausted: false };
    for (let i = 0; i < 50; i++) s = stepStamina(s, 0.1, true);
    expect(s.stamina).toBeCloseTo(0);
    s = stepStamina(s, 0.1, true);
    expect(s.exhausted).toBe(true);
    s = stepStamina(s, 1, false);
    expect(s.exhausted).toBe(true);
    s = stepStamina(s, 1, false);
    expect(s).toEqual({ stamina: 26, exhausted: false });
  });
});

describe('adaptive resolution', () => {
  const start: Adaptive = { dpr: 1.25, calm: 0, before: 0, drops: 0, capped: false };
  it('drops when slow and stops at the minimum', () => {
    let s = start;
    let fps = 20;
    for (let i = 0; i < 10; i++) s = adapt(s, (fps = Math.min(44, fps + 4)), 1.25, 0.8);
    expect(s).toMatchObject({ dpr: 0.8, capped: false });
  });
  it('restores full sharpness when lowering it did not help', () => {
    let s = start;
    for (let i = 0; i < 5; i++) s = adapt(s, 30, 1.25, 0.5);
    expect(s).toMatchObject({ dpr: 1.25, capped: true });
  });
  it('recovers slowly and never above the preset', () => {
    let s: Adaptive = { ...start, dpr: 1 };
    for (let i = 0; i < 7; i++) s = adapt(s, 60, 1.25, 0.8);
    expect(s.dpr).toBe(1);
    for (let i = 0; i < 60; i++) s = adapt(s, 60, 1.25, 0.8);
    expect(s.dpr).toBe(1.25);
  });
  it('presets get cheaper from high to low', () => {
    for (const k of ['dpr', 'shadow', 'rain', 'far', 'lampLights'] as const) {
      expect(QUALITY.low[k]).toBeLessThan(QUALITY.medium[k]);
      expect(QUALITY.medium[k]).toBeLessThan(QUALITY.high[k]);
    }
  });
});

describe('test street', () => {
  const solid = BOXES.filter((b) => !b.ghost && !b.rot);
  /** Whether a standing player at this spot would overlap the box. */
  const hits = (b: Box, [x, y, z]: number[]) =>
    Math.abs(x - b.at[0]) < b.size[0] / 2 + BODY.radius && Math.abs(z - b.at[2]) < b.size[2] / 2 + BODY.radius && y + 0.05 < b.at[1] + b.size[1] / 2 && y + 1.76 > b.at[1] - b.size[1] / 2;
  const floorBelow = ([x, y, z]: number[]) =>
    solid.some((b) => Math.abs(x - b.at[0]) <= b.size[0] / 2 && Math.abs(z - b.at[2]) <= b.size[2] / 2 && Math.abs(b.at[1] + b.size[1] / 2 - y) < 0.15);

  it('starts the player on free ground', () => {
    expect(solid.filter((b) => hits(b, [SPAWN[0], 0.02, SPAWN[2]]))).toEqual([]);
    expect(floorBelow([SPAWN[0], 0, SPAWN[2]])).toBe(true);
  });
  it('puts every crate on a floor', () => {
    for (const c of CRATES) expect(floorBelow(c.at), c.id).toBe(true);
    expect(new Set(CRATES.map((c) => c.id)).size).toBe(CRATES.length);
  });
  it('needs crouching under the beam, and the roof is out of jumping reach', () => {
    const beam = BOXES.find((b) => b.at[0] === BEAM.x && b.at[2] === BEAM.z)!;
    const gap = beam.at[1] - beam.size[1] / 2 - 0.14;
    expect(gap).toBeGreaterThan((BODY.crouchHalf + BODY.radius) * 2);
    expect(gap).toBeLessThan((BODY.standHalf + BODY.radius) * 2);
    expect(ROOF.h).toBeGreaterThan((JUMP_SPEED ** 2 / (2 * -GRAVITY)) * 2);
  });
  it('has every asset file it refers to', () => {
    const files = [...PROPS.map((p) => `props/${p.model}.glb`), 'props/wooden_crate_02.glb', 'props/rock_moss_set_01.glb', 'characters/male.glb', 'characters/female.glb', 'characters/animations.glb', 'sky.hdr'];
    for (const f of new Set(files)) expect(Object.keys(assets), f).toContain(`/public/assets3d/${f}`);
  });
  it('is fully translated', () => {
    for (const k of Object.keys(en).filter((k) => k.startsWith('w3.')) as (keyof typeof en)[]) expect(hi[k], k).toBeTruthy();
  });
});
