// Config key for the receveur (M30).
import { configKey } from '../core/config-reader.ts';
import type { ReceveurConfig } from './config.schema.ts';

export type { ReceveurConfig };

/** shared/config/client/receveur.json */
export const receveurConfig = configKey<ReceveurConfig>('client', 'receveur');
