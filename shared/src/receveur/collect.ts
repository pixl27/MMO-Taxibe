// The rule for collecting a fare by hand (M30, design notes 1.20), the same on the client (should
// the passenger be outlined?) and on the server (is this collection valid?). Pure.
import { placeSpot, type VehicleInterior } from '../vehicles/index.ts';
import type { ReceveurConfig } from './config.schema.ts';

export interface CollectCheck {
  /** The receveur stepped out of the bus (door.ts): collecting is done aboard. */
  readonly outside: boolean;
  /** The receveur is in first person. */
  readonly firstPerson: boolean;
  /** The passenger rides the receveur's bus. */
  readonly sameBus: boolean;
  readonly alreadyPaid: boolean;
  /** Distance from the receveur to the passenger on the floor plan (riderReach). Unit: meters. */
  readonly distance: number;
}

export type CollectRefusal =
  'outside' | 'notFirstPerson' | 'otherBus' | 'alreadyPaid' | 'outOfReach' | 'tooFast';

/** Why a collection is refused, or undefined if it's allowed. `slack`: lag allowance (server). */
export function collectRefusal(
  check: CollectCheck,
  receveur: ReceveurConfig,
  slack = 0,
): CollectRefusal | undefined {
  if (check.outside) return 'outside';
  if (!check.firstPerson) return 'notFirstPerson';
  if (!check.sameBus) return 'otherBus';
  if (check.alreadyPaid) return 'alreadyPaid';
  if (!(check.distance <= receveur.reachMeters + slack)) return 'outOfReach';
  return undefined;
}

/**
 * How far a rider is from a receveur standing at (x, z), on the floor plan of the bus (heights
 * don't matter: seated or standing, a rider within this distance can be reached). Infinity for a
 * place the interior doesn't have. Unit: meters.
 */
export function riderReach(
  interior: Pick<VehicleInterior, 'spots'>,
  place: number,
  x: number,
  z: number,
): number {
  const spot = placeSpot(interior, place);
  return spot ? Math.hypot(spot.position[0] - x, spot.position[2] - z) : Infinity;
}
