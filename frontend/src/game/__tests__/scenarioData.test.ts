/**
 * Static checks on every scenario's data: references resolve, every decision has
 * a defined result, misleading ORION advice is always detectable, and every
 * piece of text exists in English and Hindi.
 */
import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '../disasters/registry';
import { CHAPTER_MAP } from '../../features/story/chapters';
import { ITEMS } from '../../features/inventory/items';
import type { ActionDef, Condition, ScenarioConfig } from '../engine/types';

const scenarios = Object.values(SCENARIOS);

function itemsIn(c?: Condition) {
  return [...(c?.items ?? []), ...(c?.notItems ?? [])];
}

/** Every {en, hi} pair anywhere inside the config. */
function bilingualPairs(node: unknown, path: string, out: { path: string; en: unknown; hi: unknown }[]) {
  if (!node || typeof node !== 'object') return out;
  if ('en' in node && 'hi' in node) {
    out.push({ path, en: (node as { en: unknown }).en, hi: (node as { hi: unknown }).hi });
    return out;
  }
  for (const [k, v] of Object.entries(node)) bilingualPairs(v, `${path}.${k}`, out);
  return out;
}

function allActions(cfg: ScenarioConfig): ActionDef[] {
  const acts: ActionDef[] = cfg.events.flatMap((ev) => ev.actions);
  for (const d of Object.values(cfg.decisions)) for (const o of d.options) for (const oc of o.outcomes) acts.push(...(oc.then ?? []));
  return acts;
}

describe.each(scenarios.map((s) => [s.id, s] as const))('scenario %s', (_id, cfg) => {
  it('is wired to its chapter', () => {
    expect(CHAPTER_MAP[cfg.chapter].scenario).toBe(cfg.id);
  });

  it('places spawn and every object inside the world', () => {
    const inside = (x: number, y: number) => x >= 0 && y >= 0 && x <= cfg.world.w && y <= cfg.world.h;
    expect(inside(cfg.spawn.x, cfg.spawn.y)).toBe(true);
    for (const o of cfg.objects) expect(inside(o.x, o.y), o.id).toBe(true);
  });

  it('has unique object ids and exactly one goal', () => {
    const ids = cfg.objects.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(cfg.objects.filter((o) => o.kind === 'goal')).toHaveLength(1);
  });

  it('resolves every reference to items, logs and decisions', () => {
    for (const o of cfg.objects) {
      if (o.kind === 'item') expect(ITEMS[o.item!], `${o.id} item`).toBeDefined();
      if (o.kind === 'log') expect(cfg.logs[o.logId!], `${o.id} log`).toBeDefined();
      if (o.kind === 'decision') expect(cfg.decisions[o.decisionId!], `${o.id} decision`).toBeDefined();
      for (const it of [...itemsIn(o.requires), ...itemsIn(o.visibleWhen), ...(o.effects?.items ?? [])]) expect(ITEMS[it], `${o.id} → ${it}`).toBeDefined();
    }
    for (const d of Object.values(cfg.decisions)) {
      for (const opt of d.options) {
        for (const it of itemsIn(opt.requires)) expect(ITEMS[it], `${d.id}.${opt.id} requires ${it}`).toBeDefined();
        for (const oc of opt.outcomes) {
          for (const it of [...(oc.effects.items ?? []), ...(oc.effects.removeItems ?? []), ...itemsIn(oc.when)]) {
            expect(ITEMS[it], `${d.id}.${opt.id} → ${it}`).toBeDefined();
          }
        }
      }
    }
    for (const a of allActions(cfg)) if (a.type === 'decision') expect(cfg.decisions[a.id], `action opens ${a.id}`).toBeDefined();
  });

  it('gives every decision option a defined result (a fallback outcome without conditions)', () => {
    for (const d of Object.values(cfg.decisions)) {
      expect(d.options.length, d.id).toBeGreaterThanOrEqual(2);
      for (const opt of d.options) {
        expect(opt.outcomes.length, `${d.id}.${opt.id}`).toBeGreaterThan(0);
        expect(opt.outcomes[opt.outcomes.length - 1].when, `${d.id}.${opt.id} fallback`).toBeUndefined();
      }
    }
  });

  it('offers at least one good option in every decision', () => {
    for (const d of Object.values(cfg.decisions)) {
      const good = d.options.some((o) => o.outcomes.some((oc) => oc.quality === 'good'));
      expect(good, d.id).toBe(true);
    }
  });

  it('makes misleading ORION advice detectable and never the best choice', () => {
    for (const d of Object.values(cfg.decisions)) {
      if (!d.orion) continue;
      const rec = d.options.find((o) => o.id === d.orion!.optionId);
      expect(rec, `${d.id} recommends a real option`).toBeDefined();
      if (d.orion.reliable) {
        expect(rec!.outcomes.some((oc) => oc.quality === 'good'), `${d.id} reliable advice is good`).toBe(true);
      } else {
        expect(d.orion.confidence, `${d.id} confidence`).toBeLessThan(60);
        expect(d.manual?.en, `${d.id} manual`).toBeTruthy();
        expect(rec!.outcomes.every((oc) => oc.quality !== 'good'), `${d.id} misleading advice never pays off`).toBe(true);
      }
    }
  });

  it('defaults timed decisions to a real option', () => {
    for (const d of Object.values(cfg.decisions)) {
      if (!d.timeLimit) continue;
      expect(d.options.map((o) => o.id), d.id).toContain(d.defaultOption);
    }
  });

  it('teaches something after every bad choice', () => {
    for (const d of Object.values(cfg.decisions)) {
      for (const opt of d.options) for (const oc of opt.outcomes) {
        if (oc.quality === 'bad') expect(oc.insight?.en, `${d.id}.${opt.id} insight`).toBeTruthy();
      }
    }
  });

  it('has every text in English and Hindi', () => {
    const pairs = bilingualPairs(cfg, cfg.id, []);
    expect(pairs.length).toBeGreaterThan(10);
    for (const p of pairs) {
      expect(typeof p.en === 'string' && p.en.trim().length > 0, `${p.path}.en`).toBe(true);
      expect(typeof p.hi === 'string' && p.hi.trim().length > 0, `${p.path}.hi`).toBe(true);
    }
  });
});
