// Public interface of Networking (M5), server part. Other server modules react to players
// through the events in @taxibe/shared (playerConnected, playerDropped, ...), and register
// their own rooms with `context.rooms.register(name, RoomClass)` in init(), or add state and
// per-step logic to the world room with `worldFeatureRegistered` (see world-features.ts).
export { createGameServer, type GameServer, type GameServerOptions } from './game-server.ts';
export { createNetworkingModule, type NetworkingModuleOptions } from './module.ts';
export {
  worldFeatureRegistered,
  type WorldFeature,
  type WorldFeatureContext,
  type WorldFeatureInstance,
} from './world-features.ts';
export {
  followRiders,
  testMoverMovement,
  worldMovementRegistered,
  type WorldMovement,
  type WorldMovementContext,
  type WorldMovementFactory,
} from './world-movement.ts';
export { createWorldRoom, type WorldRoomDependencies } from './world-room.ts';
