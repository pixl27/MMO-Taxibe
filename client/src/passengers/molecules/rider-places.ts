// Molecule: where every rider is drawn. For each passenger riding a bus, their place (0 = the
// first spot in fill order) gives a seat or standing spot of the bus's interior data, in the bus's
// body frame. Pure: room state, bus poses and interiors in, a reused list of places out.
import {
  PHASE_CODES,
  placeSpot,
  type PassengerState,
  type PoseFields,
  type VehicleInterior,
} from '@taxibe/shared';

export interface RiderPlace {
  passengerId: string;
  busId: string;
  /** The bus's rendered pose. */
  bus: PoseFields;
  /** Seat or floor point in the bus's body frame (y: where the figure starts). Unit: meters. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  seated: boolean;
  paid: boolean;
}

export interface RiderPlaceSources {
  readonly passengers: {
    forEach(callback: (passenger: PassengerState, id: string) => void): void;
  };
  /** The vehicle type of a bus, or undefined when it isn't a bus. */
  vehicleOf(busId: string): string | undefined;
  /** A bus's rendered pose, or undefined when it isn't drawn this frame. */
  poseOf(busId: string): PoseFields | undefined;
  interiorOf(vehicleId: string): VehicleInterior | undefined;
  /** Height of the ground under the vehicle at rest, in its body frame. */
  groundOf(vehicleId: string): number;
}

/**
 * Fills `out` with the places of every rider that can be drawn (their bus is drawn, has an
 * interior, and has a spot for their place). Returns how many; `out` keeps its objects, so the
 * same list is reused every frame.
 */
export function placeRiders(sources: RiderPlaceSources, out: RiderPlace[]): number {
  let count = 0;
  sources.passengers.forEach((passenger, passengerId) => {
    if (passenger.phase !== PHASE_CODES.riding) return;
    const vehicleId = sources.vehicleOf(passenger.busId);
    if (vehicleId === undefined) return;
    const bus = sources.poseOf(passenger.busId);
    const interior = sources.interiorOf(vehicleId);
    if (!bus || !interior) return;
    const spot = placeSpot(interior, passenger.place);
    if (!spot) return;
    const place = (out[count] ??= {} as RiderPlace);
    place.passengerId = passengerId;
    place.busId = passenger.busId;
    place.bus = bus;
    place.x = spot.position[0];
    place.y = sources.groundOf(vehicleId) + spot.position[1];
    place.z = spot.position[2];
    place.yaw = spot.yaw;
    place.seated = spot.kind === 'seat';
    place.paid = passenger.paid;
    count++;
  });
  return count;
}
