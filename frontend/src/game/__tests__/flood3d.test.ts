import { beforeEach, describe, expect, it } from 'vitest';
import { DisasterEngine } from '../engine/DisasterEngine';
import { useRuntime } from '../engine/runtimeStore';
import { PX_PER_M } from '../engine/units';
import { getScenario } from '../disasters/registry';
import spec, { RIDGE } from '../disasters/flood/world3d';
import { spawnPoint, worldFor, worldRules } from '../world3d/missions';
import { wadeFactor } from '../world3d/motion';
import { nearestObject } from '../world3d/reach';
import { player } from '../world3d/state';
import type { Box } from '../world3d/level';
import { useGame } from '../../store/gameStore';

const cfg = getScenario('flood');
const water = (hazard: number) => spec.water!(hazard, 0, 0);

const stand = (x: number, y: number) => {
  player.pos = { x: x / PX_PER_M, y: spec.surface(x, y), z: y / PX_PER_M };
};
function start() {
  useGame.getState().resetAll();
  useGame.getState().newGame();
  useRuntime.getState().set({ modal: null });
  const e: DisasterEngine = new DisasterEngine(cfg, worldRules(spec, () => e.hazard));
  stand(cfg.spawn.x, cfg.spawn.y);
  return e;
}
const step = (e: DisasterEngine, seconds: number, x: number, y: number) => {
  for (let t = 0; t < seconds; t += 0.1) {
    useRuntime.getState().set({ modal: null });
    e.update(0.1, x, y);
  }
};

/** Walls and floors are upright boxes here; only flat strips are rotated. */
const contains = (b: Box, x: number, y: number, z: number) =>
  !b.ghost && !b.rot && Math.abs(x - b.at[0]) < b.size[0] / 2 && Math.abs(y - b.at[1]) < b.size[1] / 2 && Math.abs(z - b.at[2]) < b.size[2] / 2;

describe('3D flood map', () => {
  it('puts the water line where the engine says it is', () => {
    const e = start();
    for (const h of [0, 25, 50, 75, 100]) {
      e.hazard = h;
      const y = e.hazardY()!;
      // Below the map's south edge the town ground has ended, but the slope goes on.
      if (y <= cfg.world.h && y > 300) expect(spec.surface(700, y)).toBeCloseTo(water(h), 5);
    }
  });

  it('keeps every high-ground area above the highest flood', () => {
    for (const g of cfg.highGround) {
      const trail = g.y + g.h > 700 && g.x > 1400;
      const y = trail ? g.y + 20 : g.y + g.h / 2;
      expect(spec.surface(g.x + g.w / 2, y), `${g.x},${g.y}`).toBeGreaterThan(water(100));
    }
    expect(RIDGE).toBeGreaterThan(water(100) + 2);
  });

  it('leaves the start and every object reachable, not inside a wall', () => {
    const spots = [cfg.spawn, ...cfg.objects];
    for (const o of spots) {
      const [x, z] = [o.x / PX_PER_M, o.y / PX_PER_M];
      const y = spec.surface(o.x, o.y) + 0.9;
      const free = [0, 1, 2, 3, 4, 5, 6, 7].some((i) => {
        const [px, pz] = [x + Math.cos((i * Math.PI) / 4) * 1.5, z + Math.sin((i * Math.PI) / 4) * 1.5];
        return !spec.boxes.some((b) => contains(b, px, y, pz));
      });
      expect(free, JSON.stringify(o)).toBe(true);
    }
  });

  it('closes the gate and the roof hatch until the story opens them', () => {
    const e = start();
    expect(spec.barriers.map((b) => b.id).sort()).toEqual(['gate', 'roof_hatch']);
    expect(spec.barriers.every((b) => e.check(b.while))).toBe(true);
    useGame.getState().applyEffects({ flags: ['gate_open', 'bridge_secured'] });
    expect(spec.barriers.some((b) => e.check(b.while))).toBe(false);
  });
});

describe('3D flood rules', () => {
  beforeEach(() => {
    player.swimming = false;
  });

  it('hurts by real depth: dry, wading, then deep water', () => {
    const e = start();
    e.hazardActive = false;
    e.hazard = 30;
    const line = e.hazardY()!;
    const at = (depth: number) => {
      const y = line + (depth / 0.06) * PX_PER_M;
      stand(700, y);
      useGame.getState().applyEffects({ health: 100, energy: 100 });
      step(e, 3, 700, y);
      const { health, energy } = useGame.getState().progress;
      return { health, energy, warned: useRuntime.getState().inHazard };
    };
    expect(at(-0.5)).toMatchObject({ health: 100, warned: false });
    const wading = at(0.5);
    expect(wading).toMatchObject({ health: 100, warned: false });
    expect(wading.energy).toBeLessThan(97);
    const deep = at(1.2);
    expect(deep.health).toBeLessThan(85);
    expect(deep.warned).toBe(true);
  });

  it('is safe on the roof however high the water gets', () => {
    const e = start();
    e.hazard = 100;
    stand(430, 560);
    step(e, 3, 430, 560);
    expect(useGame.getState().progress.health).toBe(100);
    expect(e.finished).toBe(false);
  });

  it('rises slower than in 2D, because a 3D survivor is slower', () => {
    const e = start();
    e.hazardActive = true;
    stand(1640, 250);
    step(e, 10, 700, 250);
    expect(e.hazard).toBeGreaterThan(3.5);
    expect(e.hazard).toBeLessThan(5);
    expect(new DisasterEngine(cfg).cfg.hazard.rate).toBe(0.85);
  });

  it('offers only objects in reach and on the same level', () => {
    const e = start();
    const ladder = cfg.objects.find((o) => o.id === 'ladder')!;
    expect(nearestObject(e, spec, { x: ladder.x / PX_PER_M, y: spec.surface(ladder.x, ladder.y), z: ladder.y / PX_PER_M + 1 })?.id).toBe('ladder');
    expect(nearestObject(e, spec, { x: ladder.x / PX_PER_M, y: RIDGE, z: ladder.y / PX_PER_M - 1 })).toBeNull();
    expect(nearestObject(e, spec, player.pos)).toBeNull();
  });

  it('slows wading down to 45% at chest height', () => {
    expect(wadeFactor(-1)).toBe(1);
    expect(wadeFactor(1.3)).toBeCloseTo(0.45);
    expect(wadeFactor(9)).toBeCloseTo(0.45);
  });
});

describe('choosing the renderer', () => {
  it('uses 2D without WebGL 2, when turned off, and for missions without a 3D world', () => {
    // jsdom has no WebGL, like a browser that can't run the 3D version.
    expect(worldFor('flood', true)).toBeNull();
    expect(worldFor('flood', false)).toBeNull();
    expect(worldFor('earthquake', true)).toBeNull();
    expect(spawnPoint(spec, cfg.spawn)[1]).toBeGreaterThan(water(0));
  });
});
