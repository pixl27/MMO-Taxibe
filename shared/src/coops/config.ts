// Config keys for cooperatives. Types come from the schemas as type-only imports.
import { configKey } from '../core/config-reader.ts';
import type { CoopsConfig } from './config.schema.ts';

export type { CoopsConfig };

/** shared/config/client/coops.json */
export const coopsConfig = configKey<CoopsConfig>('client', 'coops');
