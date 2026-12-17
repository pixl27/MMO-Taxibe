// Skill rules (M17), pure and shared so the server can run the same checks (rule 16): training a
// level, the active loadout and the capped totals of the equipped skills. Design notes 1.22.
import type { SkillsConfig } from './config.schema.ts';
import type { SkillData, SkillEffect, SkillFile } from './data.schema.ts';
import {
  SKILL_MAX_LEVEL,
  SKILL_ROLES,
  SKILL_STAT_UNITS,
  type SkillRole,
  type SkillStat,
} from './stats.ts';
import type { SkillsView } from './events.ts';

export interface Skill extends SkillData {
  readonly role: SkillRole;
}

/** Every skill by id, in data order. */
export type SkillCatalog = ReadonlyMap<string, Skill>;

export function skillCatalog(files: readonly SkillFile[]): SkillCatalog {
  const catalog = new Map<string, Skill>();
  for (const role of SKILL_ROLES) {
    for (const file of files) {
      if (file.role === role)
        for (const skill of file.skills) catalog.set(skill.id, { ...skill, role });
    }
  }
  return catalog;
}

/** A player's skills: level per skill (0 untrained) and the skills equipped per role. */
export interface SkillProfile {
  levels: Record<string, number>;
  equipped: Record<SkillRole, string[]>;
}

export function createSkillProfile(): SkillProfile {
  return { levels: {}, equipped: { driver: [], receveur: [], cooperative: [] } };
}

export const skillLevel = (profile: SkillProfile, id: string): number => profile.levels[id] ?? 0;

/** Prerequisites still under level 1. */
export function missingPrerequisites(profile: SkillProfile, skill: Skill): string[] {
  return skill.prerequisites.filter((id) => skillLevel(profile, id) < 1);
}

export type TrainResult = 'trained' | 'unknown' | 'locked' | 'mastered';

/**
 * One level more. shortcut: no price, challenge or XP yet (the test button); the server will
 * check all three before calling this.
 */
export function trainSkill(profile: SkillProfile, catalog: SkillCatalog, id: string): TrainResult {
  const skill = catalog.get(id);
  if (!skill) return 'unknown';
  if (missingPrerequisites(profile, skill).length > 0) return 'locked';
  const level = skillLevel(profile, id);
  if (level >= SKILL_MAX_LEVEL) return 'mastered';
  profile.levels[id] = level + 1;
  return 'trained';
}

/** Equips a trained skill in a free slot of its role. False when it can't. */
export function equipSkill(
  profile: SkillProfile,
  catalog: SkillCatalog,
  slots: SkillsConfig['slots'],
  id: string,
): boolean {
  const skill = catalog.get(id);
  if (!skill || skillLevel(profile, id) < 1) return false;
  const list = profile.equipped[skill.role];
  if (list.includes(id) || list.length >= slots[skill.role]) return false;
  list.push(id);
  return true;
}

export function unequipSkill(profile: SkillProfile, id: string): void {
  for (const role of SKILL_ROLES) {
    profile.equipped[role] = profile.equipped[role].filter((equipped) => equipped !== id);
  }
}

/**
 * A profile from storage or the network, untrusted: unknown skills, bad levels, untrained or
 * extra equipped skills are dropped.
 */
export function restoreSkillProfile(
  value: unknown,
  catalog: SkillCatalog,
  slots: SkillsConfig['slots'],
): SkillProfile {
  const profile = createSkillProfile();
  if (typeof value !== 'object' || value === null) return profile;
  const { levels, equipped } = value as Partial<Record<keyof SkillProfile, unknown>>;
  if (typeof levels === 'object' && levels !== null) {
    for (const [id, level] of Object.entries(levels)) {
      if (catalog.has(id) && Number.isInteger(level) && (level as number) > 0) {
        profile.levels[id] = Math.min(level as number, SKILL_MAX_LEVEL);
      }
    }
  }
  if (typeof equipped === 'object' && equipped !== null) {
    for (const list of Object.values(equipped)) {
      if (!Array.isArray(list)) continue;
      for (const id of list) if (typeof id === 'string') equipSkill(profile, catalog, slots, id);
    }
  }
  return profile;
}

/** Value of an effect at a level (0: none). */
export const effectAt = (effect: SkillEffect, level: number): number =>
  level < 1 ? 0 : effect.perLevel[Math.min(level, SKILL_MAX_LEVEL) - 1]!;

export interface SkillTotal {
  readonly stat: SkillStat;
  readonly value: number;
  readonly cap: number;
  /** The equipped skills give more than the cap. */
  readonly capped: boolean;
}

/** What the equipped skills give, stat by stat, after the caps. Stats at 0 are left out. */
export function skillTotals(
  profile: SkillProfile,
  catalog: SkillCatalog,
  caps: SkillsConfig['caps'],
): SkillTotal[] {
  const raw = new Map<SkillStat, number>();
  for (const role of SKILL_ROLES) {
    for (const id of profile.equipped[role]) {
      const skill = catalog.get(id);
      if (!skill) continue;
      for (const effect of skill.effects) {
        const value = effectAt(effect, skillLevel(profile, id));
        const before = raw.get(effect.stat) ?? 0;
        raw.set(
          effect.stat,
          SKILL_STAT_UNITS[effect.stat] === 'tier' ? Math.max(before, value) : before + value,
        );
      }
    }
  }
  return [...raw]
    .filter(([, value]) => value > 0)
    .map(([stat, value]) => ({
      stat,
      value: Math.min(value, caps[stat]),
      cap: caps[stat],
      capped: value > caps[stat],
    }));
}

/** What the Training Center shows. */
export function skillsView(
  profile: SkillProfile,
  catalog: SkillCatalog,
  cfg: Pick<SkillsConfig, 'slots' | 'caps'>,
): SkillsView {
  const equipped = new Set(SKILL_ROLES.flatMap((role) => profile.equipped[role]));
  return {
    skills: [...catalog.values()].map((skill) => ({
      ...skill,
      level: skillLevel(profile, skill.id),
      equipped: equipped.has(skill.id),
      missing: missingPrerequisites(profile, skill),
    })),
    equipped: profile.equipped,
    slots: cfg.slots,
    totals: skillTotals(profile, catalog, cfg.caps),
  };
}
