// Join validation shared by the server (enforces it) and the client (checks early, to show a
// message before connecting). Plain code, no Zod, so it also runs in the client.
import type { ServerNetworkConfig } from './config.schema.ts';
import type { JoinOptions } from './state.ts';

/** Close/error codes the server uses to refuse a join (custom range 4000-4999). */
export const JOIN_ERRORS = {
  invalidName: 4400,
  /** A world feature refused the player's choice (e.g. an unknown crew role). */
  refused: 4403,
} as const;

/** Translation keys of the join errors, by code (shared/i18n/networking/). */
export const JOIN_ERROR_KEYS: Readonly<Record<number, string>> = {
  [JOIN_ERRORS.invalidName]: 'networking.errors.invalidName',
  [JOIN_ERRORS.refused]: 'networking.errors.joinRefused',
};

// Control characters, and the Unicode bidirectional overrides used to disguise text
// eslint-disable-next-line no-control-regex
const FORBIDDEN_NAME_CHARACTERS = /[\u0000-\u001f\u007f-\u009f‪-‮⁦-⁩]/;

/**
 * Returns the cleaned name (trimmed, inner spaces collapsed), or undefined when it is not
 * allowed. Names are always shown as plain text (design-notes 1.18).
 */
export function cleanPlayerName(
  value: unknown,
  rules: ServerNetworkConfig['playerName'],
): string | undefined {
  if (typeof value !== 'string') return undefined;
  const name = value.trim().replace(/\s+/g, ' ');
  const length = [...name].length;
  if (length < rules.minLength || length > rules.maxLength) return undefined;
  if (FORBIDDEN_NAME_CHARACTERS.test(name)) return undefined;
  return name;
}

/** Reads join options sent by a client. Returns undefined when they are not valid. */
export function parseJoinOptions(
  value: unknown,
  rules: ServerNetworkConfig['playerName'],
): JoinOptions | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const raw = value as Record<string, unknown>;
  const name = cleanPlayerName(raw['name'], rules);
  if (name === undefined) return undefined;
  return raw['crew'] === undefined ? { name } : { name, crew: raw['crew'] };
}
