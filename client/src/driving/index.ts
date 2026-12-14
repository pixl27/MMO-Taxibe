// Public interface of driving (M4, client part). Other modules follow the vehicle through the
// events in @taxibe/shared (vehicleSpawned, vehicleTelemetry, playerLocated, ridingChanged,
// vehicleImpact) and send touch
// controls with driveControl. Modules that change how the vehicle looks (liveries) read the
// visible vehicle with playerVehicle() once vehicleSpawned arrives.
export type { DrivingScene } from './templates/driving-scene.ts';
export { playerVehicle, type PlayerVehicle } from './atoms/player-vehicle.ts';
// The other players' visible vehicles (liveries paint them, the garage shows a crew's bus).
export { otherVehicle } from './atoms/other-vehicles.ts';
// Many coloured boxes as one mesh, for modules that build a place from data (the garage).
export { boxMesh } from './atoms/box-mesh.ts';
// The chase camera, for modules that follow a vehicle they don't drive (the receveur's outside
// view of their bus, M30).
export { createChaseCamera, type ChaseCamera, type RayHit } from './organisms/chase-camera.ts';
// Mouse and finger look for that camera (turn, zoom, recentre).
export { attachLook, type LookHandlers } from './molecules/look-input.ts';
