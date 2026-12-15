import { beforeEach, describe, expect, it } from 'vitest';
import { DisasterEngine } from '../engine/DisasterEngine';
import { useRuntime } from '../engine/runtimeStore';
import type { ScenarioConfig } from '../engine/types';
import { PX_PER_M } from '../engine/units';
import { getScenario } from '../disasters/registry';
import omega from '../disasters/facility/world3d';
import crash from '../disasters/crashsite/world3d';
import quake, { CEILING } from '../disasters/earthquake/world3d';
import slide, { WEIR, mudFront, mudTop, riverLevel, terrain, weirTop } from '../disasters/landslide/world3d';
import type { Box } from '../world3d/level';
import { worldRules } from '../world3d/missions';
import { nearestObject } from '../world3d/reach';
import { placeOf, type World3DSpec } from '../world3d/spec';
import { player, useWorld } from '../world3d/state';
import { makeTerrain } from '../world3d/terrain';
import { useGame } from '../../store/gameStore';

const stand = (spec: World3DSpec, x: number, z: number) => {
  player.pos = { x, y: spec.surface(x * PX_PER_M, z * PX_PER_M), z };
};
function start(cfg: ScenarioConfig, spec: World3DSpec) {
  useGame.getState().resetAll();
  useGame.getState().newGame();
  useRuntime.getState().set({ modal: null });
  const e: DisasterEngine = new DisasterEngine(cfg, worldRules(spec, () => e.hazard));
  stand(spec, cfg.spawn.x / PX_PER_M, cfg.spawn.y / PX_PER_M);
  return e;
}
const step = (e: DisasterEngine, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.1) {
    useRuntime.getState().set({ modal: null });
    e.update(0.1, player.pos.x * PX_PER_M, player.pos.z * PX_PER_M);
  }
};
const health = () => useGame.getState().progress.health;
const flags = () => useGame.getState().progress.flags;
/** Upright solid boxes only; tilted ones are scenery. */
const inside = (b: Box, x: number, y: number, z: number) =>
  !b.ghost && !b.rot && Math.abs(x - b.at[0]) < b.size[0] / 2 && Math.abs(y - b.at[1]) < b.size[1] / 2 && Math.abs(z - b.at[2]) < b.size[2] / 2;

beforeEach(() => useWorld.setState({ under: null }));

describe.each([
  ['crashsite', crash],
  ['earthquake', quake],
  ['landslide', slide],
  ['facility', omega],
] as const)('3D %s map', (id, spec) => {
  const cfg = getScenario(id);

  it('leaves the start, every object and every landing point free to stand at', () => {
    const landings = Object.values(cfg.decisions).flatMap((d) => d.options.flatMap((o) => o.outcomes.flatMap((oc) => (oc.teleport ? [oc.teleport] : []))));
    const spots = [
      ...[cfg.spawn, ...landings].map((s) => ({ at: [s.x / PX_PER_M, 0, s.y / PX_PER_M], ring: 0 })),
      ...cfg.objects.map((o) => ({ at: placeOf(spec, o), ring: 1.5 })),
    ];
    for (const { at, ring } of spots) {
      const free = [0, 1, 2, 3, 4, 5, 6, 7].some((i) => {
        const [x, z] = [at[0] + Math.cos((i * Math.PI) / 4) * ring, at[2] + Math.sin((i * Math.PI) / 4) * ring];
        const y = spec.surface(x * PX_PER_M, z * PX_PER_M) + 0.9;
        return !spec.boxes.some((b) => inside(b, x, y, z));
      });
      expect(free, `${at}`).toBe(true);
    }
  });

  it('shows every barrier of the map and opens it with the same flag', () => {
    const e = start(cfg, spec);
    expect(spec.barriers.map((b) => b.id)).toEqual(cfg.walls.filter((w) => w.id).map((w) => w.id));
    expect(spec.barriers.every((b) => e.check(b.while))).toBe(true);
    useGame.getState().applyEffects({ flags: ['exit_clear', 'route_found', 'system_active', 'door_a_open', 'core_open'] });
    expect(spec.barriers.some((b) => e.check(b.while))).toBe(false);
  });

  it('only changes objects that exist', () => {
    const ids = cfg.objects.map((o) => o.id);
    for (const v of Object.keys(spec.views ?? {})) expect(ids).toContain(v);
  });
});

describe('earthquake rules in 3D', () => {
  const cfg = getScenario('earthquake');

  it('counts as cover only under a table, not next to one', () => {
    const e = start(cfg, quake);
    e.shakeUntil = e.t + 30;
    stand(quake, 11.5, 18);
    step(e, 0.2);
    expect(e.inCover).toBe(false);
    expect(e.debrisImpact(230, 360)).toBe(true);
    useWorld.setState({ under: 'desk_lobby' });
    step(e, 0.2);
    expect(e.inCover).toBe(true);
    expect(e.debrisImpact(230, 360)).toBe(false);
  });

  it('offers tables before the quake as well as during it', () => {
    const e = start(cfg, quake);
    const at = { x: 11.5, y: 0, z: 18 };
    expect(nearestObject(e, quake, at)?.id).toBe('desk_lobby');
    e.shakeUntil = e.t + 5;
    expect(nearestObject(e, quake, at)?.id).toBe('desk_lobby');
  });

  it('protects someone holding on, even beside the breaking windows', () => {
    // In 2D the survivor stays where they are; this used to be fatal.
    const e = new DisasterEngine(cfg);
    useGame.getState().applyEffects({ health: 100, flags: ['quake_on', 'covered'] });
    e.shakeUntil = e.t + 10;
    const before = health();
    for (let t = 0; t < 5; t += 0.1) {
      useRuntime.getState().set({ modal: null });
      e.update(0.1, 600, 150);
    }
    expect(health()).toBe(before);
  });

  it('does not let the foreshock cut the main quake short', () => {
    const e = start(cfg, quake);
    stand(quake, 45, 20);
    step(e, 20);
    expect(flags()).toContain('quake_on');
    expect(e.shaking).toBe(true);
    // Past both foreshock times (24 s in 2D, 38 s here) the station is quiet because the quake ended, not before.
    step(e, 5);
    expect(flags()).toContain('quake_over');
    expect(e.shaking).toBe(false);
  });

  it('braces against a wall in the same room, clear of the doorways', () => {
    for (const [x, y] of [[200, 500], [600, 150], [520, 480], [900, 410], [1100, 800]]) {
      const b = quake.brace!(x, y);
      expect(Math.sign(b.x - 428) === Math.sign(x - 428) && Math.sign(b.x - 848) === Math.sign(x - 848), `${x},${y}`).toBe(true);
      expect(quake.boxes.some((w) => inside(w, b.x / PX_PER_M, 0.9, b.y / PX_PER_M))).toBe(false);
    }
  });

  it('drops debris indoors and beside buildings, never in the open courtyard', () => {
    const over = quake.roof!.over;
    expect(quake.roof!.height).toBe(CEILING);
    expect(over(10, 25)).toBe(true);
    expect(over(71.8, 20)).toBe(false);
    expect(over(80, 25)).toBe(false);
    expect(over(71.5, 10)).toBe(true);
  });

  it('opens the fissures where the map marks danger', () => {
    for (const p of quake.pits!) {
      const z = cfg.dangerZones.find((d) => d.id === p.id)!;
      expect(p.box.at[0]).toBeCloseTo((z.x + z.w / 2) / PX_PER_M);
      expect(p.box.size[2]).toBeCloseTo(z.h / PX_PER_M);
      // Climbing out never puts the player back in.
      expect(p.out(p.box.at[2])[0]).toBeLessThan(z.x / PX_PER_M - 0.4);
    }
  });
});

describe('landslide rules in 3D', () => {
  const cfg = getScenario('landslide');

  it('interpolates the ground exactly like its triangles', () => {
    const t = makeTerrain((x, z) => x * 2 - z, [0, 4, 0, 4], 1);
    expect(t.at(1.25, 2.5)).toBeCloseTo(0);
    expect(t.at(3.9, 0.1)).toBeCloseTo(7.7);
    expect(t.at(-5, 2)).toBeCloseTo(-2);
  });

  it('fills the gully down to the line the engine uses, and nothing beside it', () => {
    const e = start(cfg, slide);
    e.hazard = 60;
    const front = e.hazardY()! / PX_PER_M;
    expect(mudFront(60)).toBeCloseTo(front);
    expect(mudTop(60, 35.5, front - 5) - terrain.at(35.5, front - 5)).toBeGreaterThan(0.7);
    expect(mudTop(60, 35.5, front + 2)).toBeLessThan(terrain.at(35.5, front + 2));
    for (const x of [20, 25.9, 45.1, 55]) expect(mudTop(60, x, 10)).toBe(-Infinity);
    expect(mudTop(0, 35.5, 5)).toBeLessThan(terrain.at(35.5, 5));
  });

  it('never gets deep enough to swim in', () => {
    for (let h = 5; h <= 100; h += 5) for (let z = 1; z < 53; z += 1) for (let x = 26.5; x < 45; x += 1) expect(mudTop(h, x, z) - terrain.at(x, z)).toBeLessThan(1.3);
  });

  it('hurts in deep mud, and the overhang beside it is safe', () => {
    const e = start(cfg, slide);
    useGame.getState().applyEffects({ flags: ['rumble'] });
    e.hazard = 70;
    stand(slide, 35.5, 20);
    step(e, 2);
    expect(health()).toBeLessThan(85);
    stand(slide, 22.5, 47.5);
    // Damage is applied twice a second, so let the last of it through first.
    step(e, 0.6);
    const left = health();
    e.hazard = 100;
    step(e, 3);
    expect(health()).toBe(left);
    expect(e.finished).toBe(false);
  });

  it('keeps the route to the weir out of the mud', () => {
    for (let x = 20; x <= 57; x += 0.5) expect(mudTop(100, x, 58.5)).toBeLessThan(terrain.at(Math.min(x, 56), 58.5) + 0.15);
  });

  it('lets the player cross the river only on the weir', () => {
    expect(slide.surface(1200, 1190)).toBeCloseTo(weirTop);
    expect(weirTop - riverLevel(WEIR.z0)).toBeGreaterThan(1);
    const blocked = (z: number) => slide.boxes.some((b) => inside(b, 60, weirTop + 0.9, z));
    for (const z of [5, 30, 50, 63]) expect(slide.boxes.some((b) => inside(b, 60, slide.surface(1200, z * PX_PER_M) + 0.9, z)), `${z}`).toBe(true);
    expect(blocked(59.5)).toBe(false);
  });

  it('grows trees clear of the trails, the river and the gully', () => {
    const solid = slide.pines!.filter((p) => p.solid);
    expect(solid.length).toBeGreaterThan(25);
    for (const { at: [x, , z] } of solid) {
      expect(slide.worn!(x, z)).toBe(0);
      expect(x > 25 && x < 46 && z < 57).toBe(false);
      expect(x > 56 && x < 64.5).toBe(false);
    }
  });

  it('is slower than in 2D, but hazards in the scenario itself are unchanged', () => {
    const e = start(cfg, slide);
    e.hazardActive = true;
    useGame.getState().applyEffects({ flags: ['rumble'] });
    step(e, 10);
    expect(e.hazard).toBeGreaterThan(9.5);
    expect(e.hazard).toBeLessThan(10.5);
    expect(cfg.hazard.rate).toBe(1.5);
  });
});

describe('the bunker in the landslide', () => {
  const cfg = getScenario('landslide');
  const hatch = cfg.objects.find((o) => o.id === 'shelter')!;

  it('opens into its own room in 3D, and reads its note in 2D', () => {
    const flat = new DisasterEngine(cfg);
    flat.interact(hatch);
    expect(useRuntime.getState().modal?.type).toBe('log');

    const e = start(cfg, slide);
    let through = '';
    e.on('passage', (o) => (through = (o as { id: string }).id));
    e.interact(hatch);
    expect(useRuntime.getState().modal).toBeNull();
    expect(through).toBe('shelter');
  });

  it('is a dry room with everything in reach and a way out', () => {
    const e = start(cfg, slide);
    useGame.getState().applyEffects({ flags: ['in_bunker'] });
    const { to } = slide.passages!.shelter;
    expect(slide.indoors!(to[0], to[2])).toEqual({ x: hatch.x, y: hatch.y });
    expect(mudTop(100, to[0], to[2])).toBe(-Infinity);
    for (const id of ['bunker_note', 'bunker_kit', 'bunk', 'bunker_exit']) {
      const [x, , z] = placeOf(slide, cfg.objects.find((o) => o.id === id)!);
      expect(slide.indoors!(x, z), id).not.toBeNull();
      const reached = [0, 0.8, 1.2, 1.6].some((r) => [0, 1, 2, 3, 4, 5, 6, 7].some((a) => {
        const p = { x: x + Math.cos(a * 0.785) * r, y: 0, z: z + Math.sin(a * 0.785) * r };
        return !slide.boxes.some((b) => inside(b, p.x, 0.9, p.z)) && nearestObject(e, slide, p)?.id === id;
      }));
      expect(reached, id).toBe(true);
    }
    const out = slide.passages!.bunker_exit.to;
    expect(slide.indoors!(out[0], out[2])).toBeNull();
  });

  it('lets the slide pass while the player waits inside', () => {
    const e = start(cfg, slide);
    useGame.getState().applyEffects({ flags: ['in_bunker', 'rumble'], health: -40 });
    e.hazardActive = true;
    e.hazard = 20;
    const before = health();
    e.openDecision('bunker');
    e.choose(cfg.decisions.bunker, 'wait');
    expect(e.hazard).toBeGreaterThan(50);
    expect(health()).toBeGreaterThan(before);
  });

  it('always starts the mission outside', () => {
    useGame.getState().applyEffects({ flags: ['in_bunker'] });
    new DisasterEngine(cfg);
    expect(flags()).not.toContain('in_bunker');
  });
});
