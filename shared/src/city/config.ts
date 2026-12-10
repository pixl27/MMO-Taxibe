// Config keys for the generated city. Types come from the schemas as type-only imports.
import { configKey } from '../core/config-reader.ts';
import type { CityConfig } from './config.schema.ts';

export type { CityConfig };

/** shared/config/client/city.json */
export const cityConfig = configKey<CityConfig>('client', 'city');
