/** Stamina, hydration, quick slots, carry weight and usable gear. */
import { beforeEach, describe, expect, it } from 'vitest';
import { decide, obj, prog, resetPlayer, rt, start, use } from '../../test/helpers';
import { freshProgress, useGame } from '../../store/gameStore';
import { CARRY_CAPACITY, ITEMS, QUICK_SLOTS, carryWeight, type ItemId } from '../../features/inventory/items';
import { SCENARIOS } from '../disasters/registry';
import en from '../../locales/en';
import hi from '../../locales/hi';

beforeEach(resetPlayer);
const give = (...items: ItemId[]) => useGame.getState().applyEffects({ items }, { silent: true });

describe('sprint and stamina', () => {
  it('runs out after about five seconds, then needs to recover before sprinting again', () => {
    const e = start('crashsite');
    const { x, y } = e.cfg.spawn;
    for (let i = 0; i < 51; i++) e.update(0.1, x, y, true, true);
    expect(e.stamina).toBe(0);
    expect(e.canSprint).toBe(false);
    for (let i = 0; i < 10; i++) e.update(0.1, x, y);
    expect(e.canSprint, 'still out of breath').toBe(false);
    for (let i = 0; i < 15; i++) e.update(0.1, x, y);
    expect(e.canSprint).toBe(true);
  });

  it('is blocked when carrying too much', () => {
    const e = start('crashsite');
    give(...(Array(20).fill('medkit') as ItemId[]));
    expect(carryWeight(prog().inventory)).toBeGreaterThan(CARRY_CAPACITY);
    expect(e.encumbered).toBe(true);
    expect(e.canSprint).toBe(false);
  });

  it('one of everything fits in the pack', () => {
    const all = Object.fromEntries(Object.keys(ITEMS).map((id) => [id, id === 'comm_part' ? 2 : 1]));
    expect(carryWeight(all)).toBeLessThanOrEqual(CARRY_CAPACITY);
  });
});

describe('hydration', () => {
  const walk = (seconds: number, sprint = false) => {
    const e = start('crashsite');
    for (let i = 0; i < seconds * 10; i++) e.update(0.1, e.cfg.spawn.x, e.cfg.spawn.y, true, sprint);
  };

  it('drops slowly while walking and faster while sprinting', () => {
    walk(60);
    const walked = 100 - prog().hydration;
    expect(walked).toBeGreaterThan(3);
    expect(walked).toBeLessThan(10);
    resetPlayer();
    walk(60, true);
    expect(100 - prog().hydration).toBeGreaterThan(walked);
  });

  it('hurts when empty, and water restores it', () => {
    start('crashsite'); // starting a mission guarantees at least 30
    const e = start('crashsite');
    useGame.getState().applyEffects({ hydration: -100 }, { silent: true });
    for (let i = 0; i < 50; i++) e.update(0.1, e.cfg.spawn.x, e.cfg.spawn.y);
    expect(prog().health).toBeLessThan(100);
    give('water');
    expect(e.useItem('water')).toBe(true);
    expect(prog().hydration).toBe(50);
  });

  it('a new mission never starts below 30', () => {
    useGame.getState().applyEffects({ hydration: -95 }, { silent: true });
    start('flood');
    expect(prog().hydration).toBe(30);
  });
});

describe('quick slots', () => {
  it('fills with usable items as they are found, without passive gear or duplicates', () => {
    give('medkit', 'rope', 'medkit', 'water');
    expect(prog().quickSlots).toEqual(['medkit', 'water', null, null, null]);
  });

  it('empties a slot when the last one is used', () => {
    give('medkit');
    useGame.getState().applyEffects({ health: -50 }, { silent: true });
    useGame.getState().useItem('medkit');
    expect(prog().quickSlots[0]).toBeNull();
  });

  it('assigns, swaps and clears', () => {
    const { setQuickSlot } = useGame.getState();
    give('medkit', 'water');
    setQuickSlot(1, 'medkit');
    expect(prog().quickSlots.slice(0, 2)).toEqual(['water', 'medkit']);
    setQuickSlot(0, null);
    expect(prog().quickSlots.slice(0, 2)).toEqual([null, 'medkit']);
  });

  it('refuses passive items, items not carried and slots that do not exist', () => {
    const { setQuickSlot } = useGame.getState();
    give('rope');
    setQuickSlot(0, 'rope');
    setQuickSlot(0, 'medkit');
    setQuickSlot(QUICK_SLOTS, null);
    expect(prog().quickSlots).toEqual(Array(QUICK_SLOTS).fill(null));
  });

  it('old saves without hydration or quick slots still load', () => {
    const old: Partial<ReturnType<typeof freshProgress>> = { ...freshProgress(), inventory: { field_manual: 1, ration: 2, flashlight: 1 } };
    delete old.quickSlots;
    delete old.hydration;
    useGame.getState().load(null, old as ReturnType<typeof freshProgress>);
    expect(prog().hydration).toBe(100);
    expect(prog().quickSlots).toEqual(['ration', 'flashlight', null, null, null]);
  });

  it('a checkpoint restores the slots along with the items', () => {
    give('medkit');
    const e = start('crashsite');
    useGame.getState().applyEffects({ health: -50 }, { silent: true });
    e.useItem('medkit');
    e.restoreCheckpoint();
    expect(prog().quickSlots[0]).toBe('medkit');
    expect(prog().inventory.medkit).toBe(1);
  });
});

describe('usable gear', () => {
  it('the flashlight toggles and is not consumed', () => {
    give('flashlight');
    const e = start('crashsite');
    expect(e.vision).toBe('light');
    e.useItem('flashlight');
    expect(e.vision).toBe('dark');
    expect(rt().lightOn).toBe(false);
    expect(prog().inventory.flashlight).toBe(1);
  });

  it('a flare burns for 25 seconds and is consumed; a second is not wasted meanwhile', () => {
    give('flare', 'flare');
    const e = start('crashsite');
    expect(e.useItem('flare')).toBe(true);
    expect(e.vision).toBe('flare');
    expect(e.useItem('flare')).toBe(false);
    expect(prog().inventory.flare).toBe(1);
    for (let i = 0; i < 252; i++) e.update(0.1, e.cfg.spawn.x, e.cfg.spawn.y);
    expect(e.vision).toBe('dark');
  });
});

describe('navigation', () => {
  it('points at the nearest decision until the goal is open, then at the goal', () => {
    const e = start('crashsite');
    expect(e.waypoint()?.id).toBe('console');
    decide(e, 'console', 'full');
    expect(e.waypoint()?.id).toBe('exit');
  });

  it('counts decisions and logs as explored', () => {
    const e = start('crashsite');
    const before = e.explored();
    use(e, 'log_crew');
    decide(e, 'console', 'full');
    expect(e.explored()).toEqual({ done: before.done + 2, total: before.total });
  });

  it('every mission always has something to point at from the start', () => {
    for (const id of Object.keys(SCENARIOS)) expect(start(id).waypoint(), id).not.toBeNull();
  });

  it('heading follows movement', () => {
    const e = start('crashsite');
    const { x, y } = obj(e, 'console');
    e.update(0.1, x, y);
    e.update(0.1, x, y + 10, true);
    expect(e.heading).toBeCloseTo(Math.PI / 2);
  });
});

it('every interface string exists in English and Hindi', () => {
  expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
  for (const [k, v] of Object.entries(hi)) expect(v.trim().length, k).toBeGreaterThan(0);
});
