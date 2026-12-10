// Config keys for liveries. Types come from the schemas as type-only imports.
import { configKey } from '../core/config-reader.ts';
import type { LiveryConfig } from './config.schema.ts';

export type { LiveryConfig };

/** shared/config/client/livery.json */
export const liveryConfig = configKey<LiveryConfig>('client', 'livery');
