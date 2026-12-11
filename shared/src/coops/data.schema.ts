// Schema for cooperatives (M17). Files: shared/data/coops/<id>.json, one per cooperative. A
// cooperative (kaoperativa) works like a guild: players join it at its house and take its
// missions, each a number of loops on one of its line variants. Code never hard-codes a
// cooperative (CLAUDE.md rule 10); names are fictional (design notes 1.13).
import { ANY_DATA_FILE, defineDataSchema, z } from '../schema.ts';

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lowercase letters, digits and dashes');
const key = z.string().regex(/^coops\.[a-zA-Z0-9.]+$/, 'key in shared/i18n/coops/');

const missionSchema = z.strictObject({
  id,
  variantId: z.string().min(1).describe('Line variant driven (shared/data/lines/).'),
  loops: z.number().int().min(1).max(20).describe('Loops of the route to finish the mission.'),
  titleKey: key,
  textKey: key.describe('What the cooperative asks, shown once the mission is taken.'),
});

export const cooperativeSchema = z.strictObject({
  id,
  nameKey: key,
  missions: z.array(missionSchema).min(1),
});

export type Cooperative = z.infer<typeof cooperativeSchema>;
export type Mission = z.infer<typeof missionSchema>;

/** Checks across files: each id matches its file name, mission ids are unique game-wide. */
export function checkCoopsData(files: ReadonlyMap<string, unknown>): string[] {
  const problems: string[] = [];
  const missions = new Set<string>();
  for (const [file, value] of files) {
    const coop = value as Cooperative;
    if (coop.id !== file) problems.push(`${file}.json: id "${coop.id}" must match the file name`);
    for (const mission of coop.missions) {
      if (missions.has(mission.id)) problems.push(`${file}.json: mission "${mission.id}" repeats`);
      missions.add(mission.id);
    }
  }
  return problems;
}

export const dataSchemas = [
  defineDataSchema({
    module: 'coops',
    files: { [ANY_DATA_FILE]: cooperativeSchema },
    check: checkCoopsData,
  }),
];
