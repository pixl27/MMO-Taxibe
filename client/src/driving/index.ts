// Public interface of driving (M4, client part). Other modules follow the vehicle through the
// events in @taxibe/shared (vehicleSpawned, vehicleTelemetry, vehicleImpact) and send touch
// controls with driveControl; nothing else is needed from here.
export type { DrivingScene } from './templates/driving-scene.ts';
