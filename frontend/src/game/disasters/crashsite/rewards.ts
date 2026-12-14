import type { ScenarioConfig } from '../../engine/types';

const rewards: ScenarioConfig['rewards'] = {
  completion: { xp: 100, credits: 40 },
  base: 300,
  healthWeight: 2,
  goodBonus: 50,
  discoveryBonus: 40,
  timePenalty: 0.5,
};

export default rewards;
