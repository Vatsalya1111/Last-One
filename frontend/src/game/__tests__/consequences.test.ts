/** Player-driven decisions: conditions, injuries, hunger, time, and the survival report made from them. */
import { beforeEach, describe, expect, it } from 'vitest';
import { SCENARIOS } from '../disasters/registry';
import { INJURIES, factors, handicap, isStepBack } from '../engine/consequences';
import type { DisasterEngine } from '../engine/DisasterEngine';
import type { Effects } from '../engine/types';
import { gradeOf } from '../report';
import { ITEMS } from '../../features/inventory/items';
import { obj, prog, resetPlayer, rt, start, tick, use } from '../../test/helpers';
import { useGame } from '../../store/gameStore';

const give = (e: Effects) => useGame.getState().applyEffects(e, { silent: true });
const pick = (e: DisasterEngine, decision: string, option: string) => {
  e.choose(e.cfg.decisions[decision], option);
  const m = rt().modal;
  if (m?.type !== 'outcome') throw new Error('no outcome');
  e.resolveOutcome(m.outcome);
  return m.outcome;
};
const report = () => {
  const m = rt().modal;
  if (m?.type !== 'complete') throw new Error('not complete');
  return m.report;
};
beforeEach(resetPlayer);

describe('decisions depend on the survivor', () => {
  const gate = (option: string, o: { stamina?: number; before?: Effects } = {}) => {
    resetPlayer();
    const e = start('flood');
    if (o.before) give(o.before);
    if (o.stamina !== undefined) e.stamina = o.stamina;
    e.hazardActive = true;
    e.hazard = 10;
    const was = prog().health;
    const oc = pick(e, 'trail', option);
    return { quality: oc.quality, lost: was - prog().health, injuries: prog().injuries.map((i) => i.id), water: e.hazard - 10, seconds: e.t };
  };
  it('lets a rested survivor vault the gate, and hurts a tired or injured one', () => {
    expect(gate('jump', { stamina: 100 })).toMatchObject({ quality: 'good', lost: 0, injuries: [] });
    expect(gate('jump', { stamina: 20 })).toMatchObject({ quality: 'bad', lost: 14, injuries: ['leg'] });
    expect(gate('jump', { before: { injuries: ['leg'] } }).quality).toBe('bad');
  });
  it('makes the lock harder with a cut hand', () => {
    expect(gate('force')).toMatchObject({ quality: 'good', lost: 0 });
    expect(gate('force', { before: { injuries: ['cut'] } })).toMatchObject({ quality: 'risky', lost: 9 });
  });
  it('lets the water rise for as long as the choice takes', () => {
    const [jump, force, wait] = ['jump', 'force', 'wait'].map((o) => gate(o));
    expect(jump.seconds).toBeLessThan(force.seconds);
    expect(force.seconds).toBeLessThan(wait.seconds);
    expect(wait.water).toBeGreaterThan(force.water * 2);
  });
  it('is never random', () => {
    expect(gate('jump', { stamina: 54 })).toEqual(gate('jump', { stamina: 54 }));
  });

  it('never offers two options with the same result, in any mission', () => {
    for (const cfg of Object.values(SCENARIOS))
      for (const d of Object.values(cfg.decisions)) {
        const seen = d.options.map((o) => JSON.stringify([o.time ?? 0, o.outcomes.map((x) => [x.effects, x.teleport])]));
        expect(new Set(seen).size, `${cfg.id}.${d.id}`).toBe(seen.length);
      }
  });
  it('tells the player exactly what the good outcome needs', () => {
    for (const cfg of Object.values(SCENARIOS))
      for (const d of Object.values(cfg.decisions))
        for (const o of d.options) {
          if (o.outcomes.length < 2) continue;
          // The flashlight in the ambulance only adds a find, and waiting in the bunker is good either way, so it isn't announced.
          if (['flood.vehicle.search', 'landslide.bunker.wait'].includes(`${cfg.id}.${d.id}.${o.id}`)) continue;
          expect(o.favours, `${cfg.id}.${d.id}.${o.id}`).toEqual(o.outcomes[0].when);
        }
  });
  it('describes the conditions with what the player has', () => {
    const now = { stamina: 40, health: 100, energy: 80, hazard: 0, injuries: [{ id: 'leg' as const, from: 'x' }], has: (i: string) => i === 'rope' };
    const f = factors({ minStamina: 55, minEnergy: 30, notInjured: ['leg', 'cut'], items: ['rope'] }, now, (i) => ITEMS[i as 'rope'].name);
    expect(f.map((x) => x.ok)).toEqual([false, true, true, false, true]);
  });
});

describe('injuries and hunger', () => {
  it('slows a sprained leg, and a medical kit treats it even at full health', () => {
    const e = start('crashsite');
    give({ injuries: ['leg'], items: ['medkit'] });
    expect(e.canSprint).toBe(false);
    expect(e.pace).toBeCloseTo(0.82);
    expect(prog().health).toBe(100);
    expect(useGame.getState().useItem('medkit')).toBe(true);
    expect(prog().injuries).toEqual([]);
    expect(e.canSprint).toBe(true);
  });
  it('bleeds from a cut until treated', () => {
    const e = start('crashsite');
    give({ injuries: ['cut'] });
    tick(e, 45, e.cfg.spawn.x, e.cfg.spawn.y);
    expect(prog().health).toBeLessThan(99);
    expect(prog().health).toBeGreaterThan(94);
  });
  it('gets worse on the way to the next mission, once, and not again on a retry', () => {
    start('crashsite');
    give({ injuries: ['cut', 'burn'] });
    const e = start('flood');
    expect(prog()).toMatchObject({ health: 90, food: 86, hydration: 90 });
    expect(prog().injuries.every((i) => i.worse)).toBe(true);
    e.restoreCheckpoint();
    start('flood');
    expect(prog().health).toBe(90);
  });
  it('makes every injury matter, and worse ones more', () => {
    const fit = handicap([]);
    for (const id of Object.keys(INJURIES) as (keyof typeof INJURIES)[]) {
      const [mild, bad] = [handicap([{ id, from: 'x' }]), handicap([{ id, from: 'x', worse: true }])];
      expect(mild).not.toEqual(fit);
      expect(bad).not.toEqual(mild);
    }
  });
  it('makes the player hungry, and a ration helps', () => {
    const e = start('crashsite');
    give({ food: -60, items: ['ration'] });
    const before = prog().food;
    tick(e, 60, e.cfg.spawn.x, e.cfg.spawn.y);
    expect(prog().food).toBeLessThan(before);
    const hungry = prog().food;
    useGame.getState().useItem('ration');
    expect(prog().food).toBe(hungry + 45);
  });
  it('loads saves from before injuries existed', () => {
    const old = { ...prog() } as Partial<ReturnType<typeof prog>>;
    delete old.food;
    delete old.injuries;
    useGame.getState().load(null, old as ReturnType<typeof prog>);
    expect(prog()).toMatchObject({ food: 100, injuries: [] });
  });
});

describe('survival report', () => {
  const crash = (choices: [string, string][], items: string[], extra?: (e: DisasterEngine) => void) => {
    resetPlayer();
    const e = start('crashsite');
    items.forEach((i) => use(e, i));
    choices.forEach(([d, o]) => pick(e, d, o));
    extra?.(e);
    use(e, 'exit');
    return report();
  };
  const careful = () => crash([['meera', 'treat'], ['activate', 'full'], ['cargo', 'low']], ['medkit', 'flashlight', 'nav', 'comm1', 'water', 'ration']);
  const reckless = () => crash([['meera', 'drag'], ['breach', 'squeeze'], ['cargo', 'grab']], []);

  it('rates careful play high and reckless play low', () => {
    expect(careful()).toMatchObject({ grade: 'excellent' });
    expect(reckless().rating).toBeLessThan(45);
    expect([95, 70, 50, 20].map(gradeOf)).toEqual(['excellent', 'good', 'risky', 'critical']);
  });
  it('lists every decision with what it really cost', () => {
    const r = reckless();
    expect(r.decisions.map((d) => d.verdict)).toEqual(['harmful', 'harmful', 'harmful']);
    expect(r.healthLost).toBe(18 + 14 + 16);
    expect(r.health).toBe(100 - r.healthLost);
    expect(r.injuries.map((i) => i.id).sort()).toEqual(['burn', 'cut', 'lungs']);
    expect(r.orion[0].en).toMatch(/health/);
  });
  it('only suggests options that were open to the player', () => {
    const without = crash([['meera', 'drag'], ['activate', 'full']], []);
    expect(without.decisions[0].better?.option.en).toMatch(/bare hands/);
    const withKit = crash([['meera', 'drag'], ['activate', 'full']], ['medkit']);
    expect(withKit.decisions[0].better?.option.en).toMatch(/medical kit/);
  });
  it('does not suggest anything better than the best choice, or judge stepping back', () => {
    expect(careful().decisions.every((d) => d.better === null || d.verdict !== 'best')).toBe(true);
    const r = crash([['breach', 'back'], ['activate', 'low']], []);
    expect(r.decisions).toHaveLength(1);
    expect(isStepBack({ quality: 'risky', text: { en: '', hi: '' }, effects: {} })).toBe(true);
  });
  it('separates damage from standing in the wrong place', () => {
    const r = crash([['activate', 'full']], [], (e) => tick(e, 2, 800, 290));
    expect(r.losses[0]).toMatchObject({ cause: 'zone' });
    expect(r.losses[0].amount).toBeGreaterThan(20);
    expect(r.orion.some((l) => /fire/.test(l.en))).toBe(true);
  });
  it('gives the same report for the same run, in both languages', () => {
    expect(careful()).toEqual(careful());
    for (const r of [careful(), reckless()]) for (const l of [...r.orion, ...r.decisions.flatMap((d) => [d.risk, ...(d.better ? [d.better.why] : [])])] as { en: string; hi: string }[]) expect(l.en && l.hi && /[\u0900-\u097f]/.test(l.hi)).toBeTruthy();
  });
  it('admits when the player followed its bad advice', () => {
    const e = start('earthquake');
    pick(e, 'quake', 'passage');
    give({ flags: ['quake_over'] });
    pick(e, 'exit', 'careful');
    use(e, 'road');
    expect(report().orion.some((l) => /did what I recommended/.test(l.en))).toBe(true);
    expect(prog().completed.earthquake).toMatchObject({ rating: report().rating, grade: report().grade });
  });
  it('remembers Devi only if she was helped', () => {
    const e = start('earthquake');
    expect(e.objectActive(obj(e, 'devi'))).toBe(false);
    give({ flags: ['quake_over'] });
    expect(e.objectActive(obj(e, 'devi'))).toBe(true);
    expect(e.optionAvailable(e.cfg.decisions.devi, 'splint')).toBe(false);
    pick(e, 'devi', 'support');
    expect(prog().flags).toContain('devi_saved');
  });
});
