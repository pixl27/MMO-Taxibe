// Public interface of driving (M4, client part). Other modules follow the vehicle through the
// events in @taxibe/shared (vehicleSpawned, vehicleTelemetry, vehicleImpact) and send touch
// controls with driveControl. Modules that change how the vehicle looks (liveries) read the
// visible vehicle with playerVehicle() once vehicleSpawned arrives.
export type { DrivingScene } from './templates/driving-scene.ts';
export { playerVehicle, type PlayerVehicle } from './atoms/player-vehicle.ts';
