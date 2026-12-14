import type { ScenarioConfig } from '../../engine/types';
import config from './config';
import events from './events';
import decisions from './decisions';
import rewards from './rewards';

const scenario: ScenarioConfig = { ...config, events, decisions, rewards };
export default scenario;
