// What a player sends about their parts, garage visits and service (fuel, repairs) (M10), with
// the validators the server uses (rule 16).
import { PART_ACTIONS, PART_REFUSALS, type PartRefusal, type PartRequest } from './parts.ts';
import { REPAIR_KINDS, type RepairKind } from './service.ts';

export const UPKEEP_MESSAGES = {
  /** Buy the next level of a part, fit it or remove it (PartRequest). */
  part: 'upkeep.part',
  /** Server → client: the request was refused ({ reason }). */
  partRefused: 'upkeep.partRefused',
  /** The driver went into the garage or came out ({ inside }), so their crew sees it too. */
  garage: 'upkeep.garage',
  /** Fill the tank, stopped at the fuel station ({}). */
  refuel: 'upkeep.refuel',
  /** Repair one thing in the garage ({ kind }). */
  repair: 'upkeep.repair',
  /** Server → client: a refuel or repair was refused ({ reason }). */
  serviceRefused: 'upkeep.serviceRefused',
} as const;

export const SERVICE_REFUSALS = [
  'notAtStation',
  'notInGarage',
  'nothingToDo',
  'noMoney',
  'busy',
  'failed',
] as const;
export type ServiceRefusal = (typeof SERVICE_REFUSALS)[number];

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

/** Whether the driver says they are inside, or undefined if the message is malformed. */
export function parseGarageVisit(raw: unknown): boolean | undefined {
  if (!isRecord(raw)) return undefined;
  const { inside } = raw;
  return typeof inside === 'boolean' ? inside : undefined;
}

export function parsePartRefusal(raw: unknown): PartRefusal | undefined {
  return isRecord(raw) ? PART_REFUSALS.find((reason) => reason === raw['reason']) : undefined;
}

export function parseRepairRequest(raw: unknown): RepairKind | undefined {
  return isRecord(raw) ? REPAIR_KINDS.find((kind) => kind === raw['kind']) : undefined;
}

export function parseServiceRefusal(raw: unknown): ServiceRefusal | undefined {
  return isRecord(raw) ? SERVICE_REFUSALS.find((reason) => reason === raw['reason']) : undefined;
}
