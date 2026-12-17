// Events of the driving module, so UI and audio follow the vehicle without importing it.
import { defineEvent } from '../core/events.ts';
import type { DriveAction } from './actions.ts';
import type { VehicleSpec } from './data.schema.ts';

/** A touch button (or any other control outside the keyboard) was pressed or released. */
export const driveControl = defineEvent<{ action: DriveAction; pressed: boolean }>(
  'vehicles.driveControl',
);

/**
 * True: the player's vehicle ignores its controls and holds the handbrake (e.g. while the player
 * is inside the garage). False: they drive again.
 */
export const driveInputBlocked = defineEvent<boolean>('vehicles.driveInputBlocked');

/** The player's vehicle appeared. */
export const vehicleSpawned = defineEvent<{
  vehicleId: string;
  /** Translation key of the vehicle name. */
  nameKey: string;
  maxSpeedKmh: number;
  /** Highest engine speed, for engine sounds. Unit: rpm. */
  redlineRpm: number;
}>('vehicles.spawned');

/**
 * Client: the player's vehicle now drives like this (parts fitted or removed, M10). Only driving
 * values differ from the vehicle's data, never its dimensions.
 */
export const playerVehicleTuned = defineEvent<{ readonly spec: VehicleSpec }>(
  'vehicles.playerVehicleTuned',
);

/** Server: a player's vehicle in a room now drives like this (parts fitted or removed, M10). */
export const vehicleTuned = defineEvent<{
  readonly roomId: string;
  readonly sessionId: string;
  readonly spec: VehicleSpec;
}>('vehicles.tuned');

/** Server: a player's vehicle is taken somewhere else, standing still (e.g. the speed road). */
export const vehiclePlaced = defineEvent<{
  readonly roomId: string;
  readonly sessionId: string;
  readonly position: readonly [number, number, number];
  /** 0 = facing +Z. Unit: radians. */
  readonly yaw: number;
}>('vehicles.placed');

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
  /** Brake pedal, 0 to 1. */
  readonly brake: number;
  readonly handbrake: boolean;
  readonly grounded: boolean;
  readonly offroad: boolean;
  /** Where the vehicle is, as drawn this frame: [x, y, z]. Unit: meters. */
  readonly position: readonly [number, number, number];
  /** Direction the vehicle faces, seen from above (0 = +Z, toward +X is positive). Unit: radians. */
  readonly yaw: number;
}

export const vehicleTelemetry = defineEvent<VehicleTelemetry>('vehicles.telemetry');

/**
 * Where the local player is, once per rendered frame: their own vehicle, or the vehicle they ride
 * in (a receveur). For maps; vehicleTelemetry is only about a vehicle the player drives.
 */
export const playerLocated = defineEvent<{
  /** As drawn this frame: [x, y, z]. Unit: meters. */
  readonly position: readonly [number, number, number];
  /** 0 = +Z, toward +X is positive. Unit: radians. */
  readonly yaw: number;
}>('vehicles.playerLocated');

/**
 * Online: the local player now rides in another player's vehicle (busId: that driver's session
 * id, '' until they are seated), or drives their own again (null). Riders see no gauges and
 * don't drive.
 */
export const ridingChanged = defineEvent<{ readonly busId: string } | null>(
  'vehicles.ridingChanged',
);

/** The vehicle hit something. `strength` is 0 to 1. */
export const vehicleImpact = defineEvent<{ strength: number }>('vehicles.impact');
