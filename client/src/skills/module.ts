// Skills (M17, client part): the player's skill profile behind the Training Center. It answers
// the Training Center (skillsViewRequested) and trains, equips or unequips on its requests. The
// rules are shared (shared/skills/rules.ts).
// shortcut: the profile lives in this browser, training is a free test button (no price,
// challenge or XP), and only upkeep reads the totals (offline wear); move the profile to the server
// with accounts (rule 16) and feed the totals to fares and passengers.
import {
  equipSkill,
  restoreSkillProfile,
  skillEquipRequested,
  skillsChanged,
  skillsConfig,
  skillsView,
  skillsViewRequested,
  skillTrainRequested,
  trainSkill,
  unequipSkill,
} from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { SKILLS } from './atoms/skill-data.ts';

const offs: (() => void)[] = [];

function stored(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null; // storage blocked or broken: start untrained
  }
}

export default defineClientModule({
  id: 'skills',
  init(context) {
    const { events } = context;
    const cfg = context.config.get(skillsConfig);
    const profile = restoreSkillProfile(stored(cfg.storageKey), SKILLS, cfg.slots);
    const show = (): void => events.emit(skillsChanged, skillsView(profile, SKILLS, cfg));
    const changed = (): void => {
      try {
        localStorage.setItem(cfg.storageKey, JSON.stringify(profile));
      } catch {
        // storage blocked: the skills last until the page closes
      }
      show();
    };
    offs.push(
      events.on(skillsViewRequested, show),
      events.on(skillTrainRequested, ({ skillId }) => {
        if (trainSkill(profile, SKILLS, skillId) === 'trained') changed();
      }),
      events.on(skillEquipRequested, ({ skillId, equip }) => {
        if (!equip) unequipSkill(profile, skillId);
        else if (!equipSkill(profile, SKILLS, cfg.slots, skillId)) return;
        changed();
      }),
    );
  },
  dispose() {
    for (const off of offs.splice(0)) off();
  },
});
