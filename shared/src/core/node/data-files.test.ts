import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ANY_DATA_FILE, defineDataSchema, z } from '../../schema.ts';
import { readModuleDataFiles, validateAllData, validateModuleData } from './data-files.ts';

const entry = defineDataSchema({
  module: 'shops',
  files: {
    registry: z.strictObject({ kinds: z.array(z.string()) }),
    [ANY_DATA_FILE]: z.strictObject({ kind: z.string() }),
  },
  required: ['registry'],
  check: (files) => {
    const kinds = (files.get('registry') as { kinds: string[] }).kinds;
    return [...files]
      .filter(([name]) => name !== 'registry')
      .filter(([, v]) => !kinds.includes((v as { kind: string }).kind))
      .map(([name]) => `${name} has an unknown kind`);
  },
});

describe('validateModuleData', () => {
  it('validates each file and runs the cross-file check', () => {
    const result = validateModuleData(
      entry,
      new Map<string, unknown>([
        ['registry', { kinds: ['garage'] }],
        ['a', { kind: 'garage' }],
        ['b', { kind: 'bakery' }],
      ]),
    );
    expect(result.problems).toEqual(['data/shops: b has an unknown kind']);
    expect(result.values.size).toBe(3);
  });

  it('reports missing required files and invalid files, and skips the check then', () => {
    const { problems } = validateModuleData(entry, new Map([['a', { kind: 1 }]]));
    expect(problems.join('\n')).toContain('data/shops/registry.json is missing');
    expect(problems.join('\n')).toContain('data/shops/a.json:');
    expect(problems.join('\n')).not.toContain('unknown kind');
  });

  it('reports files without a schema', () => {
    const strict = defineDataSchema({ module: 'm', files: { only: z.number() } });
    expect(validateModuleData(strict, new Map([['other', 1]])).problems[0]).toContain(
      'has no schema',
    );
  });
});

describe('reading data files', () => {
  it('reads JSON files and flags broken ones and uncovered folders', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'taxibe-data-'));
    const src = path.join(root, 'src');
    const data = path.join(root, 'data');
    await mkdir(path.join(data, 'orphan'), { recursive: true });
    await mkdir(path.join(data, 'shops'), { recursive: true });
    await mkdir(src);
    await writeFile(path.join(data, 'shops', 'good.json'), '{"kind":"garage"}');
    await writeFile(path.join(data, 'shops', 'broken.json'), '{');

    const read = await readModuleDataFiles('shops', data);
    expect([...read.files.keys()]).toEqual(['good']);
    expect(read.problems[0]).toContain('data/shops/broken.json: not valid JSON');

    const all = await validateAllData({ src, data });
    expect(all.problems).toEqual([
      'data/orphan/ has no data schema (add a data.schema.ts)',
      'data/shops/ has no data schema (add a data.schema.ts)',
    ]);
  });
});
