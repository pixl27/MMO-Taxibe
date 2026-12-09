import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { defineConfigSchema, z } from '../../schema.ts';
import { readConfigFiles, validateConfig, type ConfigFile } from './config-files.ts';
import { validateSharedData } from './validate-data.ts';

const schemas = [
  defineConfigSchema('server', 'police', z.strictObject({ bribeChance: z.number().min(0).max(1) })),
  defineConfigSchema('client', 'loop', z.strictObject({ steps: z.number().int() })),
];
const file = (side: 'client' | 'server', domain: string, value: unknown): ConfigFile => ({
  side,
  domain,
  file: `config/${side}/${domain}.json`,
  value,
});

describe('validateConfig', () => {
  it('accepts matching, valid files', () => {
    const { values, problems } = validateConfig(schemas, [
      file('server', 'police', { bribeChance: 0.75 }),
      file('client', 'loop', { steps: 30 }),
    ]);
    expect(problems).toEqual([]);
    expect(values.get('server/police')).toEqual({ bribeChance: 0.75 });
  });

  it('reports invalid values, unknown keys, missing files and files without schema', () => {
    const { problems } = validateConfig(schemas, [
      file('server', 'police', { bribeChance: 2, typo: 1 }),
      file('server', 'orphan', {}),
    ]);
    const text = problems.join('\n');
    expect(text).toContain('config/server/police.json');
    expect(text).toContain('config/client/loop.json is missing');
    expect(text).toContain('config/server/orphan.json has no schema');
  });

  it('reports two schemas for the same domain', () => {
    const { problems } = validateConfig(
      [...schemas, schemas[0]!],
      [file('server', 'police', { bribeChance: 0.5 }), file('client', 'loop', { steps: 30 })],
    );
    expect(problems.join()).toContain('two schemas define config "server/police"');
  });
});

describe('readConfigFiles', () => {
  it('reads both sides and reports broken JSON', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'taxibe-config-'));
    await mkdir(path.join(dir, 'client'));
    await mkdir(path.join(dir, 'server'));
    await writeFile(path.join(dir, 'client', 'loop.json'), '{"steps": 30}');
    await writeFile(path.join(dir, 'server', 'bad.json'), '{ nope');
    const { files, problems } = await readConfigFiles(dir);
    expect(files).toEqual([file('client', 'loop', { steps: 30 })]);
    expect(problems[0]).toContain('config/server/bad.json: not valid JSON');
  });
});

describe('the real shared data', () => {
  it('passes validation (same check as `pnpm validate`)', async () => {
    const report = await validateSharedData();
    expect(report.problems).toEqual([]);
    expect(report.configDomains).toBeGreaterThan(0);
  });
});
