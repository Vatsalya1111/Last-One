/**
 * Plays the whole story headless, one mission after another with the same player,
 * the way a careful player would: real-world-correct choices, reading the evidence.
 */
import { describe, expect, it } from 'vitest';
import { answer, decide, expectComplete, obj, prog, resetPlayer, rt, start, tick, use } from '../../test/helpers';
import { useGame } from '../../store/gameStore';
import { QUESTS } from '../../features/quests/quests';

describe('full story playthrough', () => {
  resetPlayer();
  const scores: Record<string, number> = {};

  it('Mission 001 — crash site', () => {
    const e = start('crashsite');
    for (const id of ['medkit', 'flashlight', 'nav', 'comm1', 'ration', 'water', 'log_crew', 'log_box']) use(e, id);
    decide(e, 'console', 'full');
    tick(e, 0.5, e.cfg.spawn.x, e.cfg.spawn.y); // flag-triggered event runs on the next tick
    expect(rt().objective?.en).toMatch(/Leave the crash site/);
    use(e, 'exit');
    scores.crashsite = expectComplete(e).score;
    expect(prog().chapter).toBe('flood');
  });

  it('Mission 002 — flood', () => {
    const e = start('flood');
    for (const id of ['ration', 'water', 'helmet', 'notice', 'diary']) use(e, id);
    decide(e, 'car', 'search');
    expect(prog().inventory.comm_unit, 'two comm parts become a comm unit (Quest 002)').toBe(1);
    decide(e, 'hall', 'skip');
    decide(e, 'ladder', 'up');
    decide(e, 'anchor', 'cross');
    use(e, 'safe');
    scores.flood = expectComplete(e).score;
    expect(prog().chapter).toBe('earthquake');
  });

  it('Mission 003 — earthquake', () => {
    const e = start('earthquake');
    for (const id of ['repair', 'comm2', 'medkit', 'seismic', 'evac']) use(e, id);
    decide(e, 'bench', 'repair');
    expect(prog().inventory.navigator).toBe(1);

    tick(e, 2, 1000, 500); // walk into the east wing
    expect(rt().modal?.type).toBe('decision');
    answer(e, 'cover');
    const desk = obj(e, 'desk_east');
    const hp = prog().health;
    tick(e, 60, desk.x, desk.y);
    expect(prog().flags).toContain('quake_over');
    expect(prog().health, 'Drop, Cover and Hold On keeps you safe').toBe(hp);

    decide(e, 'exit_door', 'careful');
    use(e, 'road');
    scores.earthquake = expectComplete(e).score;
  });

  it('Mission 004 — landslide', () => {
    const e = start('landslide');
    use(e, 'rope');
    use(e, 'shelter');
    tick(e, 2, 470, 600); // the slope starts moving
    expect(rt().modal?.type).toBe('decision');
    expect(answer(e, 'route').quality).toBe('good');
    expect(prog().flags).toContain('route_found');
    decide(e, 'weir_obj', 'rope');
    use(e, 'outpost');
    use(e, 'omega');
    scores.landslide = expectComplete(e).score;
  });

  it('Mission 005 — Facility OMEGA', () => {
    const e = start('facility');
    for (const id of ['directory', 'broadcast', 'charter', 'directive', 'containment', 'iyer', 'keycard']) use(e, id);
    decide(e, 'core_lock', 'swipe');
    use(e, 'core');
    const m = expectComplete(e);
    expect(m.nextScenario).toBe(false);
    expect(prog().chapter).toBe('ending');
  });

  it('ending and final progression', () => {
    useGame.getState().setEnding('destroy');
    const p = prog();
    expect(p.chapter).toBe('complete');
    expect(p.ending).toBe('destroy');
    expect(p.achievements).toContain('ending_destroy');
    expect(new Set(p.questsDone)).toEqual(new Set(QUESTS.map((q) => q.id)));
    expect(Object.keys(p.completed).sort()).toEqual(['crashsite', 'earthquake', 'facility', 'flood', 'landslide']);
    expect(p.discoveries.length).toBeGreaterThanOrEqual(10);
    expect(p.suspicion, 'the evidence made the player suspicious').toBeGreaterThan(40);
    expect(Object.values(scores).every((s) => s >= 50)).toBe(true);
  });
});

describe('reckless choices cost more than careful ones', () => {
  it('driving into the flood is worse than leaving the vehicle', () => {
    resetPlayer();
    const e = start('flood');
    const bad = decide(e, 'car', 'drive');
    const hpBad = prog().health;

    resetPlayer();
    const e2 = start('flood');
    const good = decide(e2, 'car', 'leave');
    expect(bad.quality).toBe('bad');
    expect(good.quality).toBe('good');
    expect(prog().health).toBeGreaterThan(hpBad);
  });

  it('running during the quake hurts; covering does not', () => {
    resetPlayer();
    const e = start('earthquake');
    tick(e, 2, 1000, 500);
    expect(answer(e, 'run').quality).toBe('bad');
    expect(prog().health).toBeLessThan(100);
  });
});
