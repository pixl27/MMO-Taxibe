// Loading and validating config files from disk (server and tools only).
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CONFIG_SIDES, configId, type ConfigSide } from '../config-reader.ts';
import { formatSchemaError, type ConfigSchemaEntry } from '../../schema.ts';
import { sharedPaths } from './paths.ts';

const SCHEMA_FILE = 'config.schema.ts';

export interface ConfigFile {
  readonly side: ConfigSide;
  readonly domain: string;
  /** Path relative to the shared package, for messages. */
  readonly file: string;
  readonly value: unknown;
}

export class ConfigValidationError extends Error {
  readonly problems: readonly string[];
  constructor(problems: readonly string[]) {
    super(`Config is invalid:\n- ${problems.join('\n- ')}`);
    this.name = 'ConfigValidationError';
    this.problems = problems;
  }
}

function isSchemaEntry(value: unknown): value is ConfigSchemaEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return (
    CONFIG_SIDES.includes(entry['side'] as ConfigSide) &&
    typeof entry['domain'] === 'string' &&
    !!entry['schema'] &&
    typeof (entry['schema'] as { safeParse?: unknown }).safeParse === 'function'
  );
}

/** Imports every shared/src/<module>/config.schema.ts and collects its `configSchemas`. */
export async function discoverConfigSchemas(
  srcDir = sharedPaths.src,
): Promise<ConfigSchemaEntry[]> {
  const entries: ConfigSchemaEntry[] = [];
  const folders = (await readdir(srcDir, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  for (const folder of folders) {
    const file = path.join(srcDir, folder, SCHEMA_FILE);
    if (!existsSync(file)) continue;
    const loaded = (await import(pathToFileURL(file).href)) as { configSchemas?: unknown };
    const list = loaded.configSchemas;
    if (!Array.isArray(list) || !list.every(isSchemaEntry)) {
      throw new TypeError(
        `${folder}/${SCHEMA_FILE} must export configSchemas: an array made with defineConfigSchema()`,
      );
    }
    entries.push(...list);
  }
  return entries;
}

/** Reads every shared/config/<side>/<domain>.json. Unparsable JSON becomes a problem, not a crash. */
export async function readConfigFiles(
  configDir = sharedPaths.config,
): Promise<{ files: ConfigFile[]; problems: string[] }> {
  const files: ConfigFile[] = [];
  const problems: string[] = [];
  for (const side of CONFIG_SIDES) {
    const dir = path.join(configDir, side);
    if (!existsSync(dir)) continue;
    for (const name of (await readdir(dir)).filter((n) => n.endsWith('.json')).sort()) {
      const file = `config/${side}/${name}`;
      try {
        const value: unknown = JSON.parse(await readFile(path.join(dir, name), 'utf8'));
        files.push({ side, domain: path.basename(name, '.json'), file, value });
      } catch (error) {
        problems.push(`${file}: not valid JSON (${(error as Error).message})`);
      }
    }
  }
  return { files, problems };
}

/**
 * Matches files with schemas and validates them. Every schema needs a file and every file
 * needs a schema; values must pass their schema. Returns the parsed values by configId().
 */
export function validateConfig(
  schemas: readonly ConfigSchemaEntry[],
  files: readonly ConfigFile[],
): { values: Map<string, unknown>; problems: string[] } {
  const values = new Map<string, unknown>();
  const problems: string[] = [];
  const schemaById = new Map<string, ConfigSchemaEntry>();
  for (const entry of schemas) {
    const id = configId(entry.side, entry.domain);
    if (schemaById.has(id)) problems.push(`two schemas define config "${id}"`);
    schemaById.set(id, entry);
  }
  const fileById = new Map(files.map((f) => [configId(f.side, f.domain), f]));
  for (const [id, entry] of schemaById) {
    const file = fileById.get(id);
    if (!file) {
      problems.push(`config/${id}.json is missing (a schema defines it)`);
      continue;
    }
    const result = entry.schema.safeParse(file.value);
    if (result.success) values.set(id, result.data);
    else problems.push(`${file.file}:\n${formatSchemaError(result.error)}`);
  }
  for (const [id, file] of fileById) {
    if (!schemaById.has(id)) {
      problems.push(`${file.file} has no schema (add it to a module's ${SCHEMA_FILE})`);
    }
  }
  return { values, problems };
}

/** Discovers, reads and validates all config. Throws ConfigValidationError listing every problem. */
export async function loadConfig(
  options: { srcDir?: string; configDir?: string } = {},
): Promise<Map<string, unknown>> {
  const schemas = await discoverConfigSchemas(options.srcDir);
  const { files, problems: readProblems } = await readConfigFiles(options.configDir);
  const { values, problems } = validateConfig(schemas, files);
  const all = [...readProblems, ...problems];
  if (all.length > 0) throw new ConfigValidationError(all);
  return values;
}
