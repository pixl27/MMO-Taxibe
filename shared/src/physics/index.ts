// Public interface of the shared physics (`@taxibe/shared/physics`): the Rapier world, the
// vehicle body and the generated city's colliders, run the same way by the client (offline
// driving and online prediction) and the server (authoritative driving). A separate entry point
// so code that does not drive never loads Rapier.
export { createPhysicsWorld, initPhysics, RAPIER } from './rapier.ts';
export { normalize, rotate, slerp, yawOf, yawQuat, type Quat } from './quat.ts';
export {
  createVehicleBody,
  type Pose,
  type VehicleAxes,
  type VehicleBody,
  type VehicleControls,
  type VehicleSnapshot,
} from './vehicle-body.ts';
export { addCityColliders, type CityColliders } from './city-colliders.ts';
export {
  behind,
  commandFromControls,
  controlsFromCommand,
  createSelfReset,
  spawnPose,
  stepVehicles,
  type DriveCommand,
  type DrivenVehicle,
  type SelfReset,
} from './vehicle-sim.ts';
export { readStateFields, writeStateFields, type VehicleStateFields } from './state-fields.ts';
