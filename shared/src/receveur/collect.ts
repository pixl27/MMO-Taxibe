// The rule for collecting a fare by hand (M30, design notes 1.20), the same on the client (should
// the passenger be outlined?) and on the server (is this collection valid?). Pure.
import type { ReceveurConfig } from './config.schema.ts';

export interface CollectCheck {
  /** The receveur is in first person. */
  readonly firstPerson: boolean;
  /** The passenger rides the receveur's bus. */
  readonly sameBus: boolean;
  readonly alreadyPaid: boolean;
  /** Distance from the receveur's eyes to the passenger, in the bus frame. Unit: meters. */
  readonly distance: number;
}

export type CollectRefusal = 'notFirstPerson' | 'otherBus' | 'alreadyPaid' | 'outOfReach';

/** Why a collection is refused, or undefined if it's allowed. `slack`: lag allowance (server). */
export function collectRefusal(
  check: CollectCheck,
  receveur: ReceveurConfig,
  slack = 0,
): CollectRefusal | undefined {
  if (!check.firstPerson) return 'notFirstPerson';
  if (!check.sameBus) return 'otherBus';
  if (check.alreadyPaid) return 'alreadyPaid';
  if (!(check.distance <= receveur.reachMeters + slack)) return 'outOfReach';
  return undefined;
}
