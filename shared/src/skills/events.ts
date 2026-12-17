// Events of skills (M17): the Training Center (UI) asks for the view when it opens, then asks to
// train, equip or unequip; the skills module answers with the new view.
import { defineEvent } from '../core/events.ts';
import type { Skill, SkillTotal } from './rules.ts';
import type { SkillRole } from './stats.ts';

export interface SkillCard extends Skill {
  readonly level: number;
  readonly equipped: boolean;
  /** Prerequisites still under level 1. */
  readonly missing: readonly string[];
}

export interface SkillsView {
  readonly skills: readonly SkillCard[];
  readonly equipped: Readonly<Record<SkillRole, readonly string[]>>;
  readonly slots: Readonly<Record<SkillRole, number>>;
  readonly totals: readonly SkillTotal[];
}

export const skillsViewRequested = defineEvent('skills.viewRequested');
export const skillsChanged = defineEvent<SkillsView>('skills.changed');
/** shortcut: the test button, one level for free; becomes a paid training with challenges. */
export const skillTrainRequested = defineEvent<{ skillId: string }>('skills.trainRequested');
export const skillEquipRequested = defineEvent<{ skillId: string; equip: boolean }>(
  'skills.equipRequested',
);
