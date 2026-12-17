// Config keys for skills. Types come from the schemas as type-only imports.
import { configKey } from '../core/config-reader.ts';
import type { SkillsConfig } from './config.schema.ts';

export type { SkillsConfig };

/** shared/config/client/skills.json */
export const skillsConfig = configKey<SkillsConfig>('client', 'skills');
