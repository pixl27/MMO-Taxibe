import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkSkillsData, skillFileSchema, type SkillFile } from './data.schema.ts';
import {
  createSkillProfile,
  equipSkill,
  restoreSkillProfile,
  skillCatalog,
  skillTotals,
  skillsView,
  trainSkill,
  unequipSkill,
} from './rules.ts';
import { SKILL_ROLES, SKILL_STATS } from './stats.ts';

const read = (path: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8'));

const files: SkillFile[] = [
  {
    role: 'driver',
    skills: [
      {
        id: 'a',
        family: 'f',
        tier: 1,
        price: 1,
        prerequisites: [],
        effects: [{ stat: 'fuelSaving', perLevel: [3, 6, 9] }],
      },
      {
        id: 'b',
        family: 'f',
        tier: 2,
        price: 1,
        prerequisites: ['a'],
        effects: [{ stat: 'fuelSaving', perLevel: [2, 4, 6] }],
      },
      {
        id: 'c',
        family: 'f',
        tier: 1,
        price: 1,
        prerequisites: [],
        effects: [{ stat: 'routeInformation', perLevel: [1, 2, 3] }],
      },
      {
        id: 'd',
        family: 'f',
        tier: 1,
        price: 1,
        prerequisites: [],
        effects: [{ stat: 'routeInformation', perLevel: [1, 1, 2] }],
      },
    ],
  },
  {
    role: 'cooperative',
    skills: [
      {
        id: 'x',
        family: 'g',
        tier: 1,
        price: 1,
        prerequisites: [],
        effects: [{ stat: 'income', perLevel: [1, 2, 3] }],
      },
    ],
  },
];
const catalog = skillCatalog(files);
const slots = { driver: 2, receveur: 2, cooperative: 1 };
const caps = Object.fromEntries(SKILL_STATS.map((s) => [s, 100])) as Record<
  (typeof SKILL_STATS)[number],
  number
>;

describe('skill training', () => {
  it('needs prerequisites at level 1 and stops at level 3', () => {
    const p = createSkillProfile();
    expect(trainSkill(p, catalog, 'b')).toBe('locked');
    expect(trainSkill(p, catalog, 'nope')).toBe('unknown');
    expect(trainSkill(p, catalog, 'a')).toBe('trained');
    expect(trainSkill(p, catalog, 'b')).toBe('trained');
    trainSkill(p, catalog, 'a');
    trainSkill(p, catalog, 'a');
    expect(trainSkill(p, catalog, 'a')).toBe('mastered');
    expect(p.levels['a']).toBe(3);
  });
});

describe('skill loadout', () => {
  it('equips trained skills only, within the slots of their role', () => {
    const p = createSkillProfile();
    expect(equipSkill(p, catalog, slots, 'a')).toBe(false);
    for (const id of ['a', 'c', 'd', 'x']) trainSkill(p, catalog, id);
    expect(equipSkill(p, catalog, slots, 'a')).toBe(true);
    expect(equipSkill(p, catalog, slots, 'a')).toBe(false);
    expect(equipSkill(p, catalog, slots, 'c')).toBe(true);
    expect(equipSkill(p, catalog, slots, 'd')).toBe(false);
    expect(equipSkill(p, catalog, slots, 'x')).toBe(true);
    unequipSkill(p, 'c');
    expect(equipSkill(p, catalog, slots, 'd')).toBe(true);
    expect(p.equipped).toEqual({ driver: ['a', 'd'], receveur: [], cooperative: ['x'] });
  });

  it('adds percents, keeps the best tier and applies caps', () => {
    const p = createSkillProfile();
    for (const id of ['a', 'a', 'a', 'b', 'b', 'b', 'c', 'c', 'd']) trainSkill(p, catalog, id);
    equipSkill(p, catalog, { ...slots, driver: 4 }, 'a');
    equipSkill(p, catalog, { ...slots, driver: 4 }, 'b');
    equipSkill(p, catalog, { ...slots, driver: 4 }, 'c');
    equipSkill(p, catalog, { ...slots, driver: 4 }, 'd');
    expect(skillTotals(p, catalog, { ...caps, fuelSaving: 12 })).toEqual([
      { stat: 'fuelSaving', value: 12, cap: 12, capped: true },
      { stat: 'routeInformation', value: 2, cap: 100, capped: false },
    ]);
  });

  it('restores a stored profile without trusting it', () => {
    const p = restoreSkillProfile(
      { levels: { a: 9, b: 1.5, zzz: 2, c: -1 }, equipped: { driver: ['a', 'b', 'zzz'], x: 3 } },
      catalog,
      slots,
    );
    expect(p.levels).toEqual({ a: 3 });
    expect(p.equipped.driver).toEqual(['a']);
    expect(restoreSkillProfile('junk', catalog, slots)).toEqual(createSkillProfile());
  });

  it('shows missing prerequisites in the view', () => {
    const view = skillsView(createSkillProfile(), catalog, { slots, caps });
    expect(view.skills.find((s) => s.id === 'b')?.missing).toEqual(['a']);
  });
});

describe('skill data', () => {
  const data = SKILL_ROLES.map((role) => skillFileSchema.parse(read(`data/skills/${role}.json`)));

  it('has 24 skills per role, valid across files', () => {
    for (const file of data) expect(file.skills).toHaveLength(24);
    expect(checkSkillsData(new Map(data.map((f) => [f.role, f])))).toEqual([]);
  });

  it('finds cycles and unknown prerequisites', () => {
    const bad: SkillFile = {
      role: 'driver',
      skills: [
        { ...files[0]!.skills[0]!, prerequisites: ['b'] },
        { ...files[0]!.skills[1]!, prerequisites: ['a', 'ghost'] },
      ],
    };
    const problems = checkSkillsData(new Map([['driver', bad]]));
    expect(problems.some((p) => p.includes('cycle'))).toBe(true);
    expect(problems.some((p) => p.includes('ghost'))).toBe(true);
  });

  it('has a name, effect and challenge for every skill in both languages', () => {
    for (const lang of ['fr', 'mg']) {
      const text = read(`i18n/skills/${lang}.json`) as {
        list: Record<string, Record<string, string>>;
        families: Record<string, string>;
        stats: Record<string, string>;
      };
      for (const stat of SKILL_STATS) expect(text.stats[stat], `${lang} ${stat}`).toBeTruthy();
      for (const skill of data.flatMap((f) => f.skills)) {
        expect(text.families[skill.family], `${lang} ${skill.family}`).toBeTruthy();
        for (const field of ['name', 'effect', 'challenge']) {
          expect(text.list[skill.id]?.[field], `${lang} ${skill.id}.${field}`).toBeTruthy();
        }
      }
    }
  });
});
