/** Behaviour of the Disaster Engine rules, driven headless. */
import { beforeEach, describe, expect, it } from 'vitest';
import { answer, decide, obj, prog, resetPlayer, rt, start, tick, use } from '../../test/helpers';
import { useGame } from '../../store/gameStore';
import type { DisasterEngine } from '../engine/DisasterEngine';

beforeEach(resetPlayer);

/** A spot deep under the flood water that is not on high ground. */
function deepWater(e: DisasterEngine) {
  e.hazardActive = true;
  e.hazard = 70;
  const surface = e.hazardY()!;
  for (let x = 100; x < e.cfg.world.w; x += 50) {
    const y = surface + 150;
    if (e.hazardDepth(x, y) > 40) return { x, y };
  }
  throw new Error('no deep water found');
}

describe('mission start', () => {
  it('tops health and energy up to 30 and snapshots a checkpoint', () => {
    useGame.getState().applyEffects({ health: -90, energy: -95 }, { silent: true });
    const e = start('flood');
    expect(prog().health).toBe(30);
    expect(prog().energy).toBe(30);
    expect(e.checkpoint.health).toBe(30);
    expect(rt().scenario?.id).toBe('flood');
    expect(rt().objective?.en).toBe(e.cfg.objective.en);
  });
});

describe('interactions', () => {
  it('picks up an item once and hides it afterwards', () => {
    const e = start('crashsite');
    use(e, 'medkit');
    expect(prog().inventory.medkit).toBe(1);
    expect(e.objectActive(obj(e, 'medkit'))).toBe(false);
  });

  it('reading a log adds a discovery and XP only the first time', () => {
    const e = start('crashsite');
    use(e, 'log_crew');
    const xp = prog().xp;
    expect(prog().discoveries).toHaveLength(1);
    use(e, 'log_crew');
    expect(prog().discoveries).toHaveLength(1);
    expect(prog().xp).toBe(xp);
  });

  it('refuses a locked object', () => {
    const e = start('facility');
    e.interact(obj(e, 'core_lock'));
    expect(rt().modal).toBeNull();
    useGame.getState().applyEffects({ items: ['keycard'] }, { silent: true });
    e.interact(obj(e, 'core_lock'));
    expect(rt().modal?.type).toBe('decision');
  });

  it('freezes the world while a dialog is open', () => {
    const e = start('crashsite');
    e.interact(obj(e, 'console'));
    const t = e.t;
    e.update(1, 100, 100);
    expect(e.t).toBe(t);
  });
});

describe('decisions', () => {
  it('applies the outcome, records the choice and unlocks the scanner', () => {
    const e = start('crashsite');
    const out = decide(e, 'console', 'full');
    expect(out.quality).toBe('good');
    expect(prog().inventory.scanner).toBe(1);
    expect(prog().decisions.at(-1)).toMatchObject({ scenario: 'crashsite', decisionId: 'activate', optionId: 'full' });
    expect(prog().flags).toContain('system_active');
  });

  it('uses the conditional outcome when its condition holds (navigator route)', () => {
    useGame.getState().applyEffects({ items: ['navigator'] }, { silent: true });
    const e = start('landslide');
    e.openDecision('fork');
    const withNav = answer(e, 'route');
    expect(withNav.quality).toBe('good');
    expect(prog().flags).toContain('route_found');

    resetPlayer();
    const e2 = start('landslide');
    e2.openDecision('fork');
    expect(answer(e2, 'route').quality).toBe('risky');
    expect(prog().flags).not.toContain('route_found');
  });

  it('does not count a repeated choice twice', () => {
    const e = start('flood');
    decide(e, 'hall', 'skip');
    const n = prog().decisions.length;
    decide(e, 'hall', 'skip');
    expect(prog().decisions.length).toBe(n);
  });

  it('refuses a "once" decision the second time', () => {
    const e = start('crashsite');
    decide(e, 'console', 'low');
    e.interact(obj(e, 'console'));
    expect(rt().modal).toBeNull();
  });

  it('raises trust when ORION is followed and suspicion when its bad advice is ignored', () => {
    const e = start('flood');
    const before = prog();
    decide(e, 'car', 'drive'); // follow unreliable advice
    expect(prog().trust).toBeGreaterThan(before.trust);

    resetPlayer();
    const e2 = start('flood');
    const s0 = prog().suspicion;
    decide(e2, 'car', 'leave');
    expect(prog().suspicion).toBeGreaterThan(s0);
  });

  it('verifying unreliable advice counts and raises suspicion', () => {
    const e = start('flood');
    const s0 = prog().suspicion;
    e.verify(e.cfg.decisions.vehicle);
    expect(prog().counters.verified).toBe(1);
    expect(prog().suspicion).toBeGreaterThan(s0);
  });

  it('teleports the player after climbing (event payload)', () => {
    const e = start('flood');
    let to: unknown = null;
    e.on('teleport', (p) => (to = p));
    decide(e, 'ladder', 'up');
    expect(to).toEqual(expect.objectContaining({ x: expect.any(Number), y: expect.any(Number) }));
  });
});

describe('hazards', () => {
  it('flood water hurts, and a life jacket halves the damage', () => {
    const e = start('flood');
    const p = deepWater(e);
    tick(e, 4, p.x, p.y);
    const lost = 100 - prog().health;
    expect(lost).toBeGreaterThan(20);

    resetPlayer();
    useGame.getState().applyEffects({ items: ['life_jacket'] }, { silent: true });
    const e2 = start('flood');
    const p2 = deepWater(e2);
    tick(e2, 4, p2.x, p2.y);
    const lostWithJacket = 100 - prog().health;
    expect(lostWithJacket).toBeGreaterThan(0);
    expect(lostWithJacket).toBeLessThan(lost * 0.6);
  });

  it('standing on high ground keeps you dry', () => {
    const e = start('flood');
    e.hazardActive = true;
    e.hazard = 95;
    const hg = e.cfg.highGround[0];
    expect(e.hazardDepth(hg.x + hg.w / 2, hg.y + hg.h / 2)).toBe(0);
  });

  it('cover protects from falling debris; a helmet halves the hit', () => {
    // Use the lobby desk: the east-wing desk would trigger the main quake dialog.
    const e = start('earthquake');
    const desk = obj(e, 'desk_lobby');
    e.shakeUntil = e.t + 30;
    e.update(0.1, desk.x, desk.y);
    expect(e.inCover).toBe(true);
    e.debrisImpact(desk.x, desk.y);
    expect(prog().health).toBe(100);

    e.update(0.1, desk.x + 300, desk.y);
    expect(e.inCover).toBe(false);
    e.debrisImpact(desk.x + 300, desk.y);
    const unprotected = 100 - prog().health;
    expect(unprotected).toBeGreaterThan(0);

    resetPlayer();
    useGame.getState().applyEffects({ items: ['helmet'] }, { silent: true });
    const e2 = start('earthquake');
    e2.shakeUntil = e2.t + 30;
    e2.update(0.1, desk.x + 300, desk.y);
    e2.debrisImpact(desk.x + 300, desk.y);
    expect(100 - prog().health).toBeLessThan(unprotected);
  });

  it('the quake starts when you enter the east wing and ends at 100%', () => {
    const e = start('earthquake');
    tick(e, 1, 1000, 500);
    expect(rt().modal?.type === 'decision' && rt().modal).toBeTruthy();
    answer(e, 'cover');
    const desk = obj(e, 'desk_east');
    tick(e, 60, desk.x, desk.y);
    expect(e.hazard).toBe(100);
    expect(prog().flags).toContain('quake_over');
    expect(e.finished).toBe(false);
  });
});

describe('failure and checkpoints', () => {
  it('drowning fails the mission; retry restores the start state and counts a death', () => {
    const e = start('flood');
    use(e, 'helmet');
    const p = deepWater(e);
    tick(e, 60, p.x, p.y);
    expect(rt().modal?.type).toBe('fail');
    expect(prog().health).toBe(0);

    e.restoreCheckpoint();
    expect(prog().health).toBe(100);
    expect(prog().inventory.helmet).toBeUndefined();
    expect(prog().counters.deaths).toBe(1);
  });

  it('leaving voluntarily restores the checkpoint without counting a death', () => {
    const e = start('crashsite');
    use(e, 'medkit');
    e.restoreCheckpoint(false);
    expect(prog().inventory.medkit).toBeUndefined();
    expect(prog().counters.deaths).toBe(0);
  });

  it('keeps achievements earned before the restore', () => {
    const e = start('crashsite');
    useGame.setState({ progress: { ...prog(), achievements: ['skeptic'] } });
    e.restoreCheckpoint();
    expect(prog().achievements).toContain('skeptic');
  });
});

describe('completion', () => {
  it('scores, rewards and advances the chapter', () => {
    const e = start('crashsite');
    e.interact(obj(e, 'exit'));
    expect(rt().modal, 'exit is locked until the survival system is on').toBeNull();
    expect(e.finished).toBe(false);
    decide(e, 'console', 'full');
    const xp0 = prog().xp;
    use(e, 'exit');
    const m = rt().modal;
    expect(m?.type).toBe('complete');
    if (m?.type !== 'complete') return;
    expect(m.score).toBeGreaterThanOrEqual(50);
    expect(m.breakdown.reduce((s, b) => s + b.value, 0)).toBeLessThanOrEqual(m.score);
    expect(m.nextScenario).toBe(true);
    expect(prog().chapter).toBe('flood');
    expect(prog().completed.crashsite?.score).toBe(m.score);
    expect(prog().xp).toBeGreaterThan(xp0);
  });

  it('cannot complete twice', () => {
    const e = start('crashsite');
    decide(e, 'console', 'full');
    use(e, 'exit');
    const score = prog().score;
    e.complete();
    expect(prog().score).toBe(score);
  });
});

describe('picking things up', () => {
  it('says what was taken, also for gear that has no quick slot', () => {
    resetPlayer();
    const e = start('earthquake');
    for (const [id, item] of [['helmet', 'helmet'], ['repair', 'repair_kit'], ['comm2', 'comm_part'], ['medkit', 'medkit']] as const) {
      e.interact(obj(e, id));
      expect(rt().picked?.items).toEqual([item]);
      expect(prog().inventory[item]).toBe(1);
    }
  });
});
