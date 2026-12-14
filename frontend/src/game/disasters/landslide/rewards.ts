import type { ScenarioConfig } from '../../engine/types';

const rewards: ScenarioConfig['rewards'] = {
  completion: { xp: 300, credits: 120 },
  base: 600,
  healthWeight: 3,
  goodBonus: 70,
  discoveryBonus: 40,
  timePenalty: 0.8,
};

export default rewards;
