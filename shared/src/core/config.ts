// Config keys for Core's own domains. Types come from the schemas as type-only imports,
// so importing these keys doesn't pull Zod into the client bundle.
import { configKey } from './config-reader.ts';
import type { I18nConfig, LoopConfig, ServerCoreConfig } from './config.schema.ts';

export type { I18nConfig, LoopConfig, ServerCoreConfig };

/** shared/config/client/loop.json */
export const loopConfig = configKey<LoopConfig>('client', 'loop');
/** shared/config/client/i18n.json */
export const i18nConfig = configKey<I18nConfig>('client', 'i18n');
/** shared/config/server/core.json */
export const serverCoreConfig = configKey<ServerCoreConfig>('server', 'core');
