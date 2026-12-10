import { configKey } from '../core/config-reader.ts';
import type { AudioConfig } from './config.schema.ts';

export type { AudioConfig };

/** shared/config/client/audio.json */
export const audioConfig = configKey<AudioConfig>('client', 'audio');
