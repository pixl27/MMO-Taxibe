// Config keys for passengers and runs. Types come from the schemas as type-only imports.
import { configKey } from '../core/config-reader.ts';
import type { PassengerNpcConfig, PassengersConfig } from './config.schema.ts';

export type { PassengerNpcConfig, PassengersConfig };

/** shared/config/client/passengers.json */
export const passengersConfig = configKey<PassengersConfig>('client', 'passengers');
