// What a player sends about their crew (M8), with validators the server uses on every message
// (rule 16). The role comes with the join (`crew` in the join options); a player in any role but
// driver then picks a bus from the synced `buses` list with `takeSeat`.
import { DRIVER_ROLE, isRoleId, type CrewRoleId } from './roles.ts';

export const CREW_MESSAGES = {
  /** Take the free seat of the player's role in a bus (any role but driver). */
  takeSeat: 'crew.takeSeat',
  /** Leave that seat (to pick another bus). */
  leaveSeat: 'crew.leaveSeat',
  /** Server → client: a takeSeat was refused (the seat was taken meanwhile, or the bus is gone). */
  seatRefused: 'crew.seatRefused',
} as const;

/** The join choice: which role. Drivers get a bus of their own. */
export interface CrewChoice {
  readonly role: CrewRoleId;
}

export interface TakeSeat {
  readonly busId: string;
}

const ID_MAX_LENGTH = 64;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Without a choice (older clients, a drivers-only game) a player is a driver. */
export function parseCrewChoice(raw: unknown): CrewChoice | undefined {
  if (raw === undefined) return { role: DRIVER_ROLE };
  if (!isRecord(raw) || !isRoleId(raw['role'])) return undefined;
  return { role: raw['role'] };
}

export function parseTakeSeat(raw: unknown): TakeSeat | undefined {
  const busId = isRecord(raw) ? raw['busId'] : undefined;
  if (typeof busId !== 'string' || busId.length === 0 || busId.length > ID_MAX_LENGTH) {
    return undefined;
  }
  return { busId };
}
