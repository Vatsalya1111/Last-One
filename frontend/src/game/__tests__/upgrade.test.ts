/** Cinematic upgrade: the opening film's script, mouse look, and the choices of Mission 001. */
import { describe, expect, it } from 'vitest';
import { FILM_LENGTH, LINES, SHOTS, SLATES, SOUNDS, rushAt, shotAt } from '../../cinematic/script';
import { LOOK, turnView } from '../world3d/motion';
import { expectComplete, obj, prog, resetPlayer, rt, start, tick, use } from '../../test/helpers';
import type { DisasterEngine } from '../engine/DisasterEngine';

describe('opening film', () => {
  it('plays its shots back to back and ends with the title', () => {
    SHOTS.forEach((s, i) => expect(s.at).toBeCloseTo(i ? SHOTS[i - 1].at + SHOTS[i - 1].length : 0));
    expect(shotAt(0).id).toBe('homeward');
    expect(shotAt(FILM_LENGTH + 5).id).toBe('title');
    expect(FILM_LENGTH).toBeLessThan(90);
  });
  it('never shows two lines at once, and leaves time to read each in both languages', () => {
    for (const list of [LINES, SLATES]) list.forEach((l, i) => i && expect(l.at).toBeGreaterThanOrEqual(list[i - 1].until));
    for (const l of LINES) for (const text of [(l.text as { en: string }).en, (l.text as { hi: string }).hi]) expect(text.length / (l.until - l.at), text).toBeLessThan(22);
    for (const x of [...LINES, ...SLATES, ...SOUNDS]) expect(x.at).toBeLessThan(FILM_LENGTH);
  });
  it('only lets the air rush during re-entry', () => {
    const at = SHOTS.find((s) => s.id === 'descent')!.at;
    expect([rushAt(5), rushAt(at + 20)]).toEqual([0, 0]);
    expect(rushAt(at + 7)).toBeGreaterThan(rushAt(at + 1));
  });
});

describe('mouse look', () => {
  const normal = { speed: 1, invertY: false };
  it('turns right for right and down for down, in proportion', () => {
    const v = turnView({ yaw: 0, pitch: 0 }, 100, 50, normal);
    expect(v.yaw).toBeCloseTo(-100 * LOOK.speed);
    expect(v.pitch).toBeCloseTo(50 * LOOK.speed);
    expect(turnView({ yaw: 0, pitch: 0 }, 100, 50, { speed: 2, invertY: true })).toEqual({ yaw: -200 * LOOK.speed, pitch: -100 * LOOK.speed });
  });
  it('ignores the size of a jump after a slow frame, and never flips over', () => {
    expect(Math.abs(turnView({ yaw: 0, pitch: 0 }, 4000, 0, normal).yaw)).toBeLessThan(0.45);
    let v = { yaw: 0, pitch: 0 };
    for (let i = 0; i < 50; i++) v = turnView(v, 0, 170, normal);
    expect(v.pitch).toBe(LOOK.down);
  });
});

describe('Mission 001 choices', () => {
  resetPlayer();
  const fresh = () => {
    resetPlayer();
    return start('crashsite');
  };
  const pick = (e: DisasterEngine, decision: string, option: string) => {
    e.choose(e.cfg.decisions[decision], option);
    const m = rt().modal;
    if (m?.type === 'outcome') e.resolveOutcome(m.outcome);
  };

  it("needs the medical kit to save Meera, uses it up, and earns the engineers' key", () => {
    const e = fresh();
    expect(e.optionAvailable(e.cfg.decisions.meera, 'treat')).toBe(false);
    use(e, 'medkit');
    expect(e.optionAvailable(e.cfg.decisions.meera, 'treat')).toBe(true);
    pick(e, 'meera', 'treat');
    expect(prog().inventory.medkit).toBeUndefined();
    expect(prog().inventory.crew_key).toBe(1);
    expect(prog().flags).toContain('meera_saved');
    expect(e.objectActive(obj(e, 'meera'))).toBe(false);
  });

  it('gives every answer for Meera a different result', () => {
    const results = ['treat', 'press', 'drag', 'leave'].map((option) => {
      const e = fresh();
      use(e, 'medkit');
      pick(e, 'meera', option);
      const p = prog();
      return JSON.stringify([p.health, p.energy, p.inventory, p.trust, p.suspicion, p.flags.filter((f) => f.startsWith('meera'))]);
    });
    expect(new Set(results).size).toBe(4);
  });

  it('can be left without switching ORION on, at a price', () => {
    const e = fresh();
    expect(e.check(obj(e, 'exit').requires)).toBe(false);
    pick(e, 'breach', 'squeeze');
    expect(prog().health).toBe(86);
    expect(prog().injuries.map((i) => i.id)).toEqual(['cut']);
    expect(prog().inventory.scanner).toBeUndefined();
    tick(e, 0.5, 260, 660);
    use(e, 'exit');
    expectComplete(e);
  });

  it('trades time and safety for supplies at the burning locker', () => {
    const outcome = (option: string) => {
      const e = fresh();
      pick(e, 'cargo', option);
      const p = prog();
      return [p.health, !!p.inventory.rope, !!p.inventory.ration];
    };
    expect(outcome('low')).toEqual([100, true, true]);
    expect(outcome('grab')).toEqual([84, true, false]);
    expect(outcome('skip')).toEqual([100, false, false]);
  });

  it("keeps Meera off the compass, because ORION won't tell", () => {
    expect(fresh().waypoint()?.id).toBe('console');
  });
});
