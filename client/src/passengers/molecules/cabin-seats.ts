// Molecule: where the seats of a bus's stand-in cabin go. One seat per seat place of the vehicle's
// interior: the cushion's top where the rider sits, facing the way they face, on a base down to
// the cabin floor. Pure: interior data in, seats in the bus's body frame out.
import type { VehicleInterior } from '@taxibe/shared';

export interface CabinSeat {
  /** Top of the cushion (where a rider sits), in the bus's body frame. Unit: meters. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Facing: 0 looks forward (+Z), π/2 looks left (+X). Unit: radians. */
  readonly yaw: number;
  /** Height of the base from the floor to the cushion's underside (0: none). Unit: meters. */
  readonly baseHeight: number;
}

/**
 * The seats of an interior. `ground`: height of the ground under the vehicle in its body frame
 * (interior heights start there); `cushion`: the cushion's thickness.
 */
export function cabinSeats(
  interior: Pick<VehicleInterior, 'floorY' | 'spots'>,
  ground: number,
  cushion: number,
): CabinSeat[] {
  return interior.spots
    .filter((spot) => spot.kind === 'seat')
    .map((spot) => ({
      x: spot.position[0],
      y: ground + spot.position[1],
      z: spot.position[2],
      yaw: spot.yaw,
      baseHeight: Math.max(0, spot.position[1] - cushion - interior.floorY),
    }));
}
