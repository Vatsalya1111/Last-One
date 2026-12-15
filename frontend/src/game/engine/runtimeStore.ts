import { create } from 'zustand';
import type { Decision, ObjectKind, Outcome, ScenarioConfig } from './types';
import type { L } from '../../locales/i18n';
import type { Report } from '../report';
import type { ItemId } from '../../features/inventory/items';

export type Modal =
  | null
  | { type: 'decision'; decision: Decision; openedAt: number }
  | { type: 'outcome'; decision: Decision; optionId: string; outcome: Outcome; seconds: number }
  | { type: 'log'; logId: string }
  | { type: 'sign'; title: L; text: L }
  | { type: 'complete'; score: number; report: Report; breakdown: { label: string; value: number }[]; nextScenario: boolean }
  | { type: 'fail'; reason: L }
  | { type: 'pause' }
  | { type: 'inventory' }
  | { type: 'map' };

export interface RuntimeState {
  scenario: ScenarioConfig | null;
  runId: number;
  phase: string;
  objective: L | null;
  warning: L | null;
  hazard: number;
  hazardActive: boolean;
  stability: number;
  shaking: boolean;
  inHazard: boolean;
  elapsed: number;
  prompt: { id: string; kind: ObjectKind; label: L; locked: boolean } | null;
  stamina: number;
  exhausted: boolean;
  inCover: boolean;
  lightOn: boolean;
  /** Decisions made and logs read in this mission, out of all there are. */
  explored: { done: number; total: number };
  selectedSlot: number;
  /** What was just picked up, for the card that shows where it went. */
  picked: { items: ItemId[]; at: number } | null;
  subtitle: { text: string; tone: 'calm' | 'warn' | 'cold' } | null;
  modal: Modal;
  set: (p: Partial<RuntimeState>) => void;
}

export const useRuntime = create<RuntimeState>((set) => ({
  scenario: null,
  runId: 0,
  phase: 'explore',
  objective: null,
  warning: null,
  hazard: 0,
  hazardActive: false,
  stability: 100,
  shaking: false,
  inHazard: false,
  elapsed: 0,
  prompt: null,
  stamina: 100,
  exhausted: false,
  inCover: false,
  lightOn: true,
  explored: { done: 0, total: 0 },
  selectedSlot: 0,
  picked: null,
  subtitle: null,
  modal: null,
  set: (p) => set(p),
}));
