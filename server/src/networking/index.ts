// Public interface of Networking (M5), server part. Other server modules react to players
// through the events in @taxibe/shared (playerConnected, playerDropped, ...), and register
// their own rooms with `context.rooms.register(name, RoomClass)` in init().
export { createGameServer, type GameServer, type GameServerOptions } from './game-server.ts';
export { createNetworkingModule, type NetworkingModuleOptions } from './module.ts';
export { createWorldRoom, type WorldRoomDependencies } from './world-room.ts';
