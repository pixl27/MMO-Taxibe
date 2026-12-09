// Entry point "@taxibe/shared/schema": schema validation helpers (Zod).
// Used at build time, by tools and by the server. The game client imports only types from
// schemas (`import type`), so Zod stays out of the phone download.
import { z } from 'zod';
import type { ConfigSide } from './core/config-reader.ts';

export { z };

/** A config domain's schema, exported by a module's `config.schema.ts` in `configSchemas`. */
export interface ConfigSchemaEntry {
  readonly side: ConfigSide;
  readonly domain: string;
  readonly schema: z.ZodType;
}

export function defineConfigSchema(
  side: ConfigSide,
  domain: string,
  schema: z.ZodType,
): ConfigSchemaEntry {
  return { side, domain, schema };
}

/** Matches any data file that has no schema of its own, in DataSchemaEntry.files. */
export const ANY_DATA_FILE = '*';

/**
 * Content files of a module: shared/data/<module>/<name>.json. Exported by a module's
 * `data.schema.ts` in `dataSchemas`. Validated by `pnpm validate` (CI) and when loaded.
 */
export interface DataSchemaEntry {
  /** Folder name under shared/data/. */
  readonly module: string;
  /** Schema per file name (without .json). ANY_DATA_FILE ('*') covers every other file. */
  readonly files: Readonly<Record<string, z.ZodType>>;
  /** Files that must exist (e.g. a registry). */
  readonly required?: readonly string[];
  /** Checks across files, e.g. references between them. Gets parsed values by file name. */
  readonly check?: (files: ReadonlyMap<string, unknown>) => string[];
}

export function defineDataSchema(entry: DataSchemaEntry): DataSchemaEntry {
  return entry;
}

export class SchemaValidationError extends Error {
  constructor(context: string, details: string) {
    super(`${context} is invalid:\n${details}`);
    this.name = 'SchemaValidationError';
  }
}

/** Readable, multi-line description of what failed. */
export function formatSchemaError(error: z.ZodError): string {
  return z.prettifyError(error);
}

/** Parses `value` with `schema`, or throws SchemaValidationError naming `context`. */
export function parseWith<Schema extends z.ZodType>(
  schema: Schema,
  value: unknown,
  context: string,
): z.infer<Schema> {
  const result = schema.safeParse(value);
  if (!result.success) throw new SchemaValidationError(context, formatSchemaError(result.error));
  return result.data;
}
