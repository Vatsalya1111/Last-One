import type { ScenarioConfig } from '../../engine/types';

const rewards: ScenarioConfig['rewards'] = {
  completion: { xp: 200, credits: 50 },
  base: 400,
  healthWeight: 1,
  goodBonus: 40,
  discoveryBonus: 60,
  timePenalty: 0.3,
};

export default rewards;
