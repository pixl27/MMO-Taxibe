import { configKey } from '../core/config-reader.ts';
import type { PassengersConfig } from './config.schema.ts';

export type { PassengersConfig } from './config.schema.ts';

export const passengersConfig = configKey<PassengersConfig>('client', 'passengers');
