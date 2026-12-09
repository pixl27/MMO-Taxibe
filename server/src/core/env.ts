// Environment variables: secrets and machine-specific settings only (CLAUDE.md rule 19).
// Game tuning values belong in shared/config/, not here (rule 11).
import { existsSync } from 'node:fs';
import path from 'node:path';
import { LOG_LEVELS } from '@taxibe/shared';
import { parseWith, z } from '@taxibe/shared/schema';

export const envSchema = z.object({
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info').describe('Lowest log level printed.'),
  SERVER_PORT: z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .optional()
    .describe('Port the game server listens on (used by Networking, M5).'),
});

export type ServerEnv = z.infer<typeof envSchema>;

/** The repo root's .env, used in local development. Docker passes variables directly. */
const repoEnvFile = path.resolve(import.meta.dirname, '../../../.env');

/** Loads .env (if present) into process.env, then validates. Throws on invalid values. */
export function loadEnv(
  source: NodeJS.ProcessEnv = process.env,
  envFile: string | undefined = repoEnvFile,
): ServerEnv {
  if (envFile && source === process.env && existsSync(envFile)) process.loadEnvFile(envFile);
  // Empty values (e.g. "SERVER_PORT=" copied from .env.example) count as unset
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  return parseWith(envSchema, cleaned, 'Environment variables');
}
