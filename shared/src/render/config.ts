import { configKey } from '../core/config-reader.ts';
import type { RenderConfig } from './config.schema.ts';

export type { RenderConfig };

/** shared/config/client/render.json */
export const renderConfig = configKey<RenderConfig>('client', 'render');
