// Config keys for traffic rules. Types come from the schemas as type-only imports.
import { configKey } from '../core/config-reader.ts';
import type { TrafficConfig, TrafficServerConfig } from './config.schema.ts';

export type { TrafficConfig, TrafficServerConfig };

/** shared/config/client/traffic.json */
export const trafficConfig = configKey<TrafficConfig>('client', 'traffic');
/** shared/config/server/traffic.json */
export const trafficServerConfig = configKey<TrafficServerConfig>('server', 'traffic');
