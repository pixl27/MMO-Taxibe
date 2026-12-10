import { configKey } from '../core/config-reader.ts';
import type { ClientNetworkConfig, ServerNetworkConfig } from './config.schema.ts';

export type { ClientNetworkConfig, ServerNetworkConfig } from './config.schema.ts';

export const clientNetworkConfig = configKey<ClientNetworkConfig>('client', 'network');
export const serverNetworkConfig = configKey<ServerNetworkConfig>('server', 'network');
