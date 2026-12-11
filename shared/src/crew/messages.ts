// The join choice a player sends with their name (M8): which role, and for a role other than
// driver, which bus. Validated by the server (rule 16); whether the role exists is checked against
// the registered roles.
import { DRIVER_ROLE, isRoleId, type CrewRoleId } from './roles.ts';

export interface CrewChoice {
  readonly role: CrewRoleId;
  /** For any role but the driver: the bus to join. */
  readonly busId?: string;
}

const ID_MAX_LENGTH = 64;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= ID_MAX_LENGTH;

/** Without a choice (older clients, a drivers-only game) a player is a driver. */
export function parseCrewChoice(raw: unknown): CrewChoice | undefined {
  if (raw === undefined) return { role: DRIVER_ROLE };
  if (!isRecord(raw) || !isRoleId(raw['role'])) return undefined;
  const busId = raw['busId'];
  if (raw['role'] === DRIVER_ROLE) return busId === undefined ? { role: DRIVER_ROLE } : undefined;
  return isId(busId) ? { role: raw['role'], busId } : undefined;
}
