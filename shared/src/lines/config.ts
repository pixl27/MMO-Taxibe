import { configKey } from '../core/config-reader.ts';
import type { LinesConfig } from './config.schema.ts';

export type { LinesConfig } from './config.schema.ts';

export const linesConfig = configKey<LinesConfig>('client', 'lines');
