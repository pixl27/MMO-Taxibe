// Messages a receveur's client sends to the server (M30), with validators: the server parses
// every one with these and drops anything that doesn't match (rule 16). Sent through Networking.
// Positions are in the bus's body frame (design notes 1.20): meters, +Z forward, +X left; once the
// receveur stepped out of the bus, in the world (door.ts).

export const RECEVEUR_MESSAGES = {
  /** Where the receveur stands and looks inside their bus (sent while it changes). */
  pose: 'receveur.pose',
  /** The receveur switched between the outside camera and first person. */
  view: 'receveur.view',
  /** Collect this rider's fare (first person, pointing at them). */
  collectFare: 'receveur.collectFare',
  /** Server → client: a collection was refused ({ passengerId, reason }). */
  collectRefused: 'receveur.collectRefused',
  /** Step out of the bus through the nearest door (aboard), or back in (outside). */
  door: 'receveur.door',
  /** Server → client: stepping out or in was refused ({ reason }). */
  doorRefused: 'receveur.doorRefused',
} as const;

export interface ReceveurPose {
  /** The frame of x, z and yaw: the world (stepped out) or the bus. A pose sent in the frame the
   * server no longer has (it just stepped the receveur out or in) is dropped. */
  readonly outside: boolean;
  readonly x: number;
  readonly z: number;
  /** Looking direction, around the vertical. Unit: radians. */
  readonly yaw: number;
  /** Looking up (+) or down (-). Unit: radians. */
  readonly pitch: number;
}

export interface ReceveurView {
  readonly firstPerson: boolean;
}

export interface CollectFare {
  readonly passengerId: string;
}

const ID_MAX_LENGTH = 64;
/** Coordinates beyond this are nonsense inside any bus. Unit: meters. */
const MAX_COORDINATE = 50;
/** Nor beyond this in the world (a country-sized map). Unit: meters. */
const MAX_WORLD_COORDINATE = 2_000_000;
const HALF_TURN = Math.PI;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isCoordinate = (value: unknown, limit = MAX_COORDINATE): value is number =>
  typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit;
const isAngle = (value: unknown, limit: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit;

export function parseReceveurPose(raw: unknown): ReceveurPose | undefined {
  if (!isRecord(raw)) return undefined;
  const { x, z, yaw, pitch } = raw;
  const outside = raw['outside'] ?? false;
  if (typeof outside !== 'boolean') return undefined;
  const limit = outside ? MAX_WORLD_COORDINATE : MAX_COORDINATE;
  if (!isCoordinate(x, limit) || !isCoordinate(z, limit)) return undefined;
  if (!isAngle(yaw, 2 * HALF_TURN) || !isAngle(pitch, HALF_TURN / 2)) return undefined;
  return { outside, x, z, yaw, pitch };
}

export function parseReceveurView(raw: unknown): ReceveurView | undefined {
  if (!isRecord(raw) || typeof raw['firstPerson'] !== 'boolean') return undefined;
  return { firstPerson: raw['firstPerson'] };
}

export function parseCollectFare(raw: unknown): CollectFare | undefined {
  const id = isRecord(raw) ? raw['passengerId'] : undefined;
  if (typeof id !== 'string' || id.length === 0 || id.length > ID_MAX_LENGTH) return undefined;
  return { passengerId: id };
}
