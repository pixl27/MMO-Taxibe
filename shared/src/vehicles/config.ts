// Config keys for driving. Types come from the schemas as type-only imports (no Zod in the client).
import { configKey } from '../core/config-reader.ts';
import type { DrivingConfig, ServerDrivingConfig } from './config.schema.ts';

export type { DrivingConfig, ServerDrivingConfig };

/** shared/config/client/driving.json */
export const drivingConfig = configKey<DrivingConfig>('client', 'driving');

/** shared/config/server/driving.json */
export const serverDrivingConfig = configKey<ServerDrivingConfig>('server', 'driving');
