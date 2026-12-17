// Config schema for skills (M17): shared/config/client/skills.json. Slots and caps are game rules
// the server will own too (rule 16), so the server reads the same values when skills move there.
import { defineConfigSchema, z } from '../schema.ts';
import { SKILL_ROLES, SKILL_STATS } from './stats.ts';

const count = z.number().int().nonnegative();

export const skillsConfigSchema = z.strictObject({
  storageKey: z
    .string()
    .min(1)
    .describe('Browser storage key of the skill profile (until the server keeps it).'),
  slots: z
    .record(z.enum(SKILL_ROLES), count)
    .describe('Skills equipped at once, per role (the active loadout).'),
  caps: z
    .record(z.enum(SKILL_STATS), z.number().positive())
    .describe('Most a stat can reach from all equipped skills together: percent, seconds or tier.'),
});

export type SkillsConfig = z.infer<typeof skillsConfigSchema>;

export const configSchemas = [defineConfigSchema('client', 'skills', skillsConfigSchema)];
