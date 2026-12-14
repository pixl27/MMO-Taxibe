// What a driver sends about the look of their vehicle (M19), with the validator the server uses
// (rule 16). The server also checks the skin exists.
export const LIVERY_MESSAGES = {
  /** The skin on the sender's vehicle ({ id }). */
  skin: 'livery.skin',
} as const;

const ID_MAX_LENGTH = 64;

/** The skin id asked for, or undefined if the message is malformed. */
export function parseSkinChoice(raw: unknown): string | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  const id = (raw as Record<string, unknown>)['id'];
  return typeof id === 'string' && id.length > 0 && id.length <= ID_MAX_LENGTH ? id : undefined;
}
