// Atom: which vehicle the player drives, for modules that change how it looks (liveries).
import type { Object3D } from 'three';
import type { VehicleSpec } from '@taxibe/shared';

export interface PlayerVehicle {
  /** The visible vehicle: body and wheel models. */
  readonly object: Object3D;
  /** The vehicle's data, without fitted parts (playerVehicleTuned has those). */
  readonly spec: VehicleSpec;
}

let player: PlayerVehicle | undefined;

/** The player's visible vehicle, or undefined before vehicleSpawned and after the level closes. */
export function playerVehicle(): PlayerVehicle | undefined {
  return player;
}

/** Called by the driving scene only. */
export function setPlayerVehicle(value: PlayerVehicle | undefined): void {
  player = value;
}
