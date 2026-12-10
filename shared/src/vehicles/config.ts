// Config keys for driving. Types come from the schemas as type-only imports (no Zod in the client).
import { configKey } from '../core/config-reader.ts';
import type { DrivingConfig } from './config.schema.ts';

export type { DrivingConfig };

/** shared/config/client/driving.json */
export const drivingConfig = configKey<DrivingConfig>('client', 'driving');
