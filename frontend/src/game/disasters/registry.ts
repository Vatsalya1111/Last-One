/**
 * Scenario registry. To add a new disaster: create game/disasters/<id>/ with
 * config/events/decisions/rewards/index, import it here, and reference its id
 * from a chapter in features/story/chapters.ts. See docs/DISASTER_ENGINE_GUIDE.md.
 */
import type { ScenarioConfig } from '../engine/types';
import crashsite from './crashsite';
import flood from './flood';
import earthquake from './earthquake';
import landslide from './landslide';
import facility from './facility';

export const SCENARIOS: Record<string, ScenarioConfig> = {
  crashsite,
  flood,
  earthquake,
  landslide,
  facility,
};

export function getScenario(id: string): ScenarioConfig {
  const s = SCENARIOS[id];
  if (!s) throw new Error(`Unknown scenario: ${id}`);
  return s;
}
