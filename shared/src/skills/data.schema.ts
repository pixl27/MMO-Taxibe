// Schema for skills (M17). Files: shared/data/skills/<role>.json (driver, receveur, cooperative),
// one per role. A skill has three levels; each effect gives its value per level. Names, effects
// and unlock challenges are text: shared/i18n/skills/ under list.<id>. Design notes 1.22.
import { defineDataSchema, z } from '../schema.ts';
import { SKILL_MAX_LEVEL, SKILL_ROLES, SKILL_STATS, type SkillRole } from './stats.ts';

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lowercase letters, digits and dashes');

const effectSchema = z.strictObject({
  stat: z.enum(SKILL_STATS),
  perLevel: z
    .array(z.number().int().positive())
    .length(SKILL_MAX_LEVEL)
    .describe('Value at levels 1, 2 and 3 (not added up): percent, seconds or tier.'),
});

const skillSchema = z.strictObject({
  id,
  family: id.describe('Family inside the role (control, route, fare…); text in families.'),
  tier: z.number().int().min(1).max(3).describe('1 basic, 2 intermediate, 3 advanced.'),
  price: z.number().int().nonnegative().describe('Training price. Unit: whole ariary.'),
  prerequisites: z.array(id).describe('Skills of the same role needed at level 1 first.'),
  effects: z.array(effectSchema).min(1),
});

export const skillFileSchema = z.strictObject({
  role: z.enum(SKILL_ROLES),
  skills: z.array(skillSchema).min(1),
});

export type SkillFile = z.infer<typeof skillFileSchema>;
export type SkillData = z.infer<typeof skillSchema>;
export type SkillEffect = z.infer<typeof effectSchema>;

/** Checks across files: role matches the file, unique ids, known prerequisites, no cycles. */
export function checkSkillsData(files: ReadonlyMap<string, unknown>): string[] {
  const problems: string[] = [];
  const roleOf = new Map<string, SkillRole>();
  const all = new Map<string, SkillData>();
  for (const [file, value] of files) {
    const { role, skills } = value as SkillFile;
    if (role !== file) problems.push(`${file}.json: role "${role}" must match the file name`);
    for (const skill of skills) {
      if (all.has(skill.id)) problems.push(`${file}.json: skill "${skill.id}" repeats`);
      all.set(skill.id, skill);
      roleOf.set(skill.id, role);
    }
  }
  for (const [skillId, skill] of all) {
    for (const need of skill.prerequisites) {
      if (!all.has(need)) problems.push(`${skillId}: unknown prerequisite "${need}"`);
      else if (roleOf.get(need) !== roleOf.get(skillId)) {
        problems.push(`${skillId}: prerequisite "${need}" is of another role`);
      }
    }
  }
  const done = new Set<string>();
  const visit = (skillId: string, path: string[]): void => {
    if (path.includes(skillId)) {
      problems.push(`prerequisite cycle: ${[...path, skillId].join(' → ')}`);
      return;
    }
    if (done.has(skillId)) return;
    for (const need of all.get(skillId)?.prerequisites ?? []) visit(need, [...path, skillId]);
    done.add(skillId);
  };
  for (const skillId of all.keys()) visit(skillId, []);
  return problems;
}

export const dataSchemas = [
  defineDataSchema({
    module: 'skills',
    files: Object.fromEntries(SKILL_ROLES.map((role) => [role, skillFileSchema])),
    check: checkSkillsData,
  }),
];
