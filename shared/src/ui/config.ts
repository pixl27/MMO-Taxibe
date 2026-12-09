import { configKey } from '../core/config-reader.ts';
import type { UiConfig } from './config.schema.ts';

export type { UiConfig };

/** shared/config/client/ui.json */
export const uiConfig = configKey<UiConfig>('client', 'ui');
