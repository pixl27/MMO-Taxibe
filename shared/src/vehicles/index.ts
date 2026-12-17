// Public interface of the vehicles module (M4, shared part): vehicle data types, driving config,
// events and the driving rules (pure functions, so the server can run the same rules later).
export { DRIVE_ACTIONS, DRIVING_LEVELS, type DriveAction, type DrivingLevel } from './actions.ts';
export { VEHICLE_SOUND_ROLES, type VehicleSoundRole, type VehicleSpec } from './data.schema.ts';
export type { VehicleInterior } from './interior.schema.ts';
export {
  clampToFloor,
  distanceToFloor,
  groundInBody,
  insidePolygon,
  interiorCapacity,
  interiorProblems,
  onFloor,
  placeSpot,
  spotFillOrder,
  type FloorPoint,
} from './interior.ts';
export {
  drivingConfig,
  serverDrivingConfig,
  type DrivingConfig,
  type ServerDrivingConfig,
} from './config.ts';
export {
  driveControl,
  driveInputBlocked,
  playerLocated,
  playerVehicleTuned,
  ridingChanged,
  vehicleImpact,
  vehicleSpawned,
  vehicleTelemetry,
  vehiclePlaced,
  vehicleTuned,
  type VehicleTelemetry,
} from './events.ts';
export { arcadeAssists, isFlipped, type AssistOutput, type ChassisState } from './assists.ts';
export { initialGearbox, stepGearbox, type GearboxInput, type GearboxState } from './gearbox.ts';
export { KMH_PER_MPS } from './math.ts';
export { powertrain, type Pedals, type PowertrainOutput } from './powertrain.ts';
export { skidAmount, type SkidInput } from './skid.ts';
export { nextSteer, steerLock } from './steering.ts';
export { antiRollForces, type WheelSuspension } from './suspension.ts';
export type { Vec3 } from './vector.ts';
