// Events of the driving module, so UI and audio follow the vehicle without importing it.
import { defineEvent } from '../core/events.ts';
import type { DriveAction } from './actions.ts';

/** A touch button (or any other control outside the keyboard) was pressed or released. */
export const driveControl = defineEvent<{ action: DriveAction; pressed: boolean }>(
  'vehicles.driveControl',
);

/** The player's vehicle appeared. */
export const vehicleSpawned = defineEvent<{
  vehicleId: string;
  /** Translation key of the vehicle name. */
  nameKey: string;
  maxSpeedKmh: number;
  /** Highest engine speed, for engine sounds. Unit: rpm. */
  redlineRpm: number;
}>('vehicles.spawned');

/** The player's vehicle state, once per rendered frame. */
export interface VehicleTelemetry {
  /** Signed: negative when reversing. Unit: km/h. */
  readonly speedKmh: number;
  readonly gear: number;
  readonly rpm: number;
  /** Engine load (smoothed throttle), 0 to 1. */
  readonly load: number;
  /** True while a gear change is in progress. */
  readonly shifting: boolean;
  /** Tyre squeal, 0 to 1. */
  readonly skid: number;
  readonly grounded: boolean;
  readonly offroad: boolean;
  /** Where the vehicle is, as drawn this frame: [x, y, z]. Unit: meters. */
  readonly position: readonly [number, number, number];
  /** Direction the vehicle faces, seen from above (0 = +Z, toward +X is positive). Unit: radians. */
  readonly yaw: number;
}

export const vehicleTelemetry = defineEvent<VehicleTelemetry>('vehicles.telemetry');

/** The vehicle hit something. `strength` is 0 to 1. */
export const vehicleImpact = defineEvent<{ strength: number }>('vehicles.impact');
