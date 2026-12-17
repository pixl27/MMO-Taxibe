// Public interface of skills (M17, shared part): the 72 skills of the Training Center (data in
// shared/data/skills/), the rules for training, the loadout and capped totals, config and
// events. Client-safe.
export type { SkillData, SkillEffect, SkillFile } from './data.schema.ts';
export { skillsConfig, type SkillsConfig } from './config.ts';
export {
  skillEquipRequested,
  skillsChanged,
  skillsViewRequested,
  skillTrainRequested,
  type SkillCard,
  type SkillsView,
} from './events.ts';
export {
  createSkillProfile,
  effectAt,
  equipSkill,
  missingPrerequisites,
  restoreSkillProfile,
  skillCatalog,
  skillLevel,
  skillsView,
  skillTotals,
  trainSkill,
  unequipSkill,
  type Skill,
  type SkillCatalog,
  type SkillProfile,
  type SkillTotal,
  type TrainResult,
} from './rules.ts';
export {
  SKILL_MAX_LEVEL,
  SKILL_ROLES,
  SKILL_STAT_UNITS,
  SKILL_STATS,
  type SkillRole,
  type SkillStat,
  type SkillStatUnit,
} from './stats.ts';
