import type { ScenarioConfig } from '../../engine/types';

const rewards: ScenarioConfig['rewards'] = {
  completion: { xp: 200, credits: 80 },
  base: 500,
  healthWeight: 3,
  goodBonus: 60,
  discoveryBonus: 40,
  timePenalty: 1,
};

export default rewards;
