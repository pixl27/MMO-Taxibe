// Config key for crews (M8).
import { configKey } from '../core/config-reader.ts';
import type { CrewServerConfig } from './config.schema.ts';

export type { CrewServerConfig };

/** shared/config/server/crew.json */
export const crewServerConfig = configKey<CrewServerConfig>('server', 'crew');
