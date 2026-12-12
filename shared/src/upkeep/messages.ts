// What a player sends about their parts (M10), with the validator the server uses (rule 16).
import { PART_ACTIONS, PART_REFUSALS, type PartRefusal, type PartRequest } from './parts.ts';

export const UPKEEP_MESSAGES = {
  /** Buy the next level of a part, fit it or remove it (PartRequest). */
  part: 'upkeep.part',
  /** Server → client: the request was refused ({ reason }). */
  partRefused: 'upkeep.partRefused',
} as const;

const ID_MAX_LENGTH = 64;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function parsePartRequest(raw: unknown): PartRequest | undefined {
  if (!isRecord(raw)) return undefined;
  const { action, partId, level } = raw;
  const known = PART_ACTIONS.find((a) => a === action);
  if (!known || typeof partId !== 'string' || partId.length > ID_MAX_LENGTH) return undefined;
  if (known !== 'buy') return { action: known, partId };
  if (typeof level !== 'number' || !Number.isSafeInteger(level) || level < 1) return undefined;
  return { action: known, partId, level };
}

export function parsePartRefusal(raw: unknown): PartRefusal | undefined {
  return isRecord(raw) ? PART_REFUSALS.find((reason) => reason === raw['reason']) : undefined;
}
