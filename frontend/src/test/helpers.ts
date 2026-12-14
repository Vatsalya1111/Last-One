/** Helpers for driving the Disaster Engine headless in tests. */
import { expect } from 'vitest';
import { DisasterEngine } from '../game/engine/DisasterEngine';
import { useRuntime } from '../game/engine/runtimeStore';
import type { Outcome } from '../game/engine/types';
import { getScenario } from '../game/disasters/registry';
import { useGame, freshProgress } from '../store/gameStore';

export const rt = () => useRuntime.getState();
export const prog = () => useGame.getState().progress;

/** Fresh player, nothing carried over. */
export function resetPlayer() {
  useGame.setState({ progress: { ...freshProgress(), started: true } });
  useRuntime.getState().set({ modal: null, scenario: null, objective: null, warning: null, subtitle: null });
}

/** Start a scenario with the current player state, as GameScreen does. */
export function start(id: string) {
  const cfg = getScenario(id);
  useGame.getState().setChapter(cfg.chapter);
  return new DisasterEngine(cfg);
}

export function obj(e: DisasterEngine, id: string) {
  const o = e.cfg.objects.find((x) => x.id === id);
  if (!o) throw new Error(`No object "${id}" in ${e.cfg.id}`);
  return o;
}

/** Interact with an object and dismiss whatever dialog it opens (log, sign). */
export function use(e: DisasterEngine, id: string) {
  e.interact(obj(e, id));
  const m = rt().modal;
  if (m && (m.type === 'log' || m.type === 'sign')) e.closeModal();
}

/** Answer the decision that is currently open; returns the outcome after it is resolved. */
export function answer(e: DisasterEngine, optionId: string): Outcome {
  const m = rt().modal;
  if (m?.type !== 'decision') throw new Error(`Expected an open decision, got ${m?.type ?? 'none'}`);
  e.choose(m.decision, optionId);
  const o = rt().modal;
  if (o?.type !== 'outcome') throw new Error('Expected an outcome dialog');
  e.resolveOutcome(o.outcome);
  return o.outcome;
}

/** Walk up to a decision object, open it and answer it. */
export function decide(e: DisasterEngine, objectId: string, optionId: string): Outcome {
  e.interact(obj(e, objectId));
  return answer(e, optionId);
}

/** Advance the world `seconds` with the player standing at (x, y). Stops early if a dialog opens. */
export function tick(e: DisasterEngine, seconds: number, x: number, y: number, dt = 0.1) {
  for (let t = 0; t < seconds; t += dt) {
    if (rt().modal || e.finished) return;
    e.update(dt, x, y, false);
  }
}

export function expectComplete(e: DisasterEngine) {
  const m = rt().modal;
  expect(m?.type).toBe('complete');
  expect(e.finished).toBe(true);
  return m as Extract<typeof m, { type: 'complete' }>;
}
