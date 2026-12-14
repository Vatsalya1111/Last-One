import { create } from 'zustand';
import type { Decision, Outcome, ScenarioConfig } from './types';
import type { L } from '../../locales/i18n';

export type Modal =
  | null
  | { type: 'decision'; decision: Decision; openedAt: number }
  | { type: 'outcome'; decision: Decision; optionId: string; outcome: Outcome }
  | { type: 'log'; logId: string }
  | { type: 'sign'; title: L; text: L }
  | { type: 'complete'; score: number; breakdown: { label: string; value: number }[]; nextScenario: boolean }
  | { type: 'fail'; reason: L }
  | { type: 'pause' };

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
  prompt: { label: L; locked: boolean } | null;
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
  subtitle: null,
  modal: null,
  set: (p) => set(p),
}));
