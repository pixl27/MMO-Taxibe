// What the server syncs and sends about traffic rules (M11).
import type { OffenseNotice } from './events.ts';
import { OFFENSES } from './offenses.ts';

export const TRAFFIC_MESSAGES = {
  /** Server → a bus's crew: the bus was fined (OffenseNotice). */
  fined: 'traffic.fined',
} as const;

/** Field name on the world room's state: the phase of the traffic lights (LightState.phase). */
export const LIGHT_PHASE_STATE_FIELD = 'lightPhase';

export function parseOffenseNotice(raw: unknown): OffenseNotice | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const { offense, fineAriary } = raw as Record<string, unknown>;
  const known = OFFENSES.find((o) => o === offense);
  if (!known || typeof fineAriary !== 'number' || !Number.isSafeInteger(fineAriary)) {
    return undefined;
  }
  return { offense: known, fineAriary };
}
