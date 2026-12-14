import type { ScenarioConfig } from '../../engine/types';

const rewards: ScenarioConfig['rewards'] = {
  completion: { xp: 250, credits: 100 },
  base: 550,
  healthWeight: 3,
  goodBonus: 70,
  discoveryBonus: 40,
  timePenalty: 1,
};

export default rewards;
