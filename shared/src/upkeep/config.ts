// Config keys for bus upkeep. Types come from the schemas as type-only imports.
import { configKey } from '../core/config-reader.ts';
import type { ConditionConfig, UpkeepConfig } from './config.schema.ts';

export type { ConditionConfig, UpkeepConfig };

/** shared/config/client/upkeep.json */
export const upkeepConfig = configKey<UpkeepConfig>('client', 'upkeep');
