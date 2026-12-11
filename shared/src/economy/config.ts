// Config keys for the economy and day cycle (M9).
import { configKey } from '../core/config-reader.ts';
import type { EconomyConfig, TimeConfig } from './config.schema.ts';

export type { EconomyConfig, TimeConfig };

/** shared/config/client/time.json */
export const timeConfig = configKey<TimeConfig>('client', 'time');
/** shared/config/server/economy.json */
export const economyConfig = configKey<EconomyConfig>('server', 'economy');
