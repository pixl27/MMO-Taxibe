// Loading and validating module content files (shared/data/<module>/*.json). Server and tools.
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ANY_DATA_FILE, formatSchemaError, type DataSchemaEntry } from '../../schema.ts';
import { sharedPaths } from './paths.ts';

const SCHEMA_FILE = 'data.schema.ts';

export class DataValidationError extends Error {
  readonly problems: readonly string[];
  constructor(problems: readonly string[]) {
    super(`Data is invalid:\n- ${problems.join('\n- ')}`);
    this.name = 'DataValidationError';
    this.problems = problems;
  }
}

function isDataSchemaEntry(value: unknown): value is DataSchemaEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry['module'] === 'string' && !!entry['files'] && typeof entry['files'] === 'object'
  );
}

/** Imports every shared/src/<module>/data.schema.ts and collects its `dataSchemas`. */
export async function discoverDataSchemas(srcDir = sharedPaths.src): Promise<DataSchemaEntry[]> {
  const entries: DataSchemaEntry[] = [];
  const folders = (await readdir(srcDir, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  for (const folder of folders) {
    const file = path.join(srcDir, folder, SCHEMA_FILE);
    if (!existsSync(file)) continue;
    const loaded = (await import(pathToFileURL(file).href)) as { dataSchemas?: unknown };
    const list = loaded.dataSchemas;
    if (!Array.isArray(list) || !list.every(isDataSchemaEntry)) {
      throw new TypeError(
        `${folder}/${SCHEMA_FILE} must export dataSchemas: an array made with defineDataSchema()`,
      );
    }
    entries.push(...list);
  }
  return entries;
}

/** Reads shared/data/<module>/*.json as raw values by file name (without .json). */
export async function readModuleDataFiles(
  module: string,
  dataDir = sharedPaths.data,
): Promise<{ files: Map<string, unknown>; problems: string[] }> {
  const files = new Map<string, unknown>();
  const problems: string[] = [];
  const dir = path.join(dataDir, module);
  if (!existsSync(dir)) return { files, problems };
  for (const name of (await readdir(dir)).filter((n) => n.endsWith('.json')).sort()) {
    try {
      files.set(
        path.basename(name, '.json'),
        JSON.parse(await readFile(path.join(dir, name), 'utf8')),
      );
    } catch (error) {
      problems.push(`data/${module}/${name}: not valid JSON (${(error as Error).message})`);
    }
  }
  return { files, problems };
}

/** Validates one module's files against its entry. Returns parsed values by file name. */
export function validateModuleData(
  entry: DataSchemaEntry,
  files: ReadonlyMap<string, unknown>,
): { values: Map<string, unknown>; problems: string[] } {
  const values = new Map<string, unknown>();
  const problems: string[] = [];
  for (const name of entry.required ?? []) {
    if (!files.has(name)) problems.push(`data/${entry.module}/${name}.json is missing`);
  }
  for (const [name, value] of files) {
    const schema = entry.files[name] ?? entry.files[ANY_DATA_FILE];
    if (!schema) {
      problems.push(
        `data/${entry.module}/${name}.json has no schema in ${entry.module}/${SCHEMA_FILE}`,
      );
      continue;
    }
    const result = schema.safeParse(value);
    if (result.success) values.set(name, result.data);
    else problems.push(`data/${entry.module}/${name}.json:\n${formatSchemaError(result.error)}`);
  }
  // Cross-file checks only make sense once every file is individually valid
  if (problems.length === 0 && entry.check) {
    problems.push(...entry.check(values).map((p) => `data/${entry.module}: ${p}`));
  }
  return { values, problems };
}

/** Validates every module's data, and flags data folders that no schema covers. */
export async function validateAllData(
  dirs: { src?: string; data?: string } = {},
): Promise<{ problems: string[]; modules: number; files: number }> {
  const dataDir = dirs.data ?? sharedPaths.data;
  const entries = await discoverDataSchemas(dirs.src ?? sharedPaths.src);
  const problems: string[] = [];
  let files = 0;
  const seen = new Set<string>();
  for (const entry of entries) {
    if (seen.has(entry.module)) problems.push(`two data schemas cover data/${entry.module}/`);
    seen.add(entry.module);
    const read = await readModuleDataFiles(entry.module, dataDir);
    const result = validateModuleData(entry, read.files);
    problems.push(...read.problems, ...result.problems);
    files += read.files.size;
  }
  if (existsSync(dataDir)) {
    for (const folder of await readdir(dataDir, { withFileTypes: true })) {
      if (folder.isDirectory() && !seen.has(folder.name)) {
        problems.push(`data/${folder.name}/ has no data schema (add a ${SCHEMA_FILE})`);
      }
    }
  }
  return { problems, modules: entries.length, files };
}

/** Loads and validates one module's data. Throws DataValidationError listing every problem. */
export async function loadModuleData(
  module: string,
  dirs: { src?: string; data?: string } = {},
): Promise<Map<string, unknown>> {
  const entry = (await discoverDataSchemas(dirs.src)).find((e) => e.module === module);
  if (!entry) throw new DataValidationError([`no data schema for module "${module}"`]);
  const read = await readModuleDataFiles(module, dirs.data);
  const result = validateModuleData(entry, read.files);
  const problems = [...read.problems, ...result.problems];
  if (problems.length > 0) throw new DataValidationError(problems);
  return result.values;
}
