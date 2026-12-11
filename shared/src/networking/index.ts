// Public interface of Networking (M5), shared part. Client-safe (no Zod, no Node).
export {
  clientNetworkConfig,
  serverNetworkConfig,
  type ClientNetworkConfig,
  type ServerNetworkConfig,
} from './config.ts';
export {
  connectionStatusChanged,
  connectRequested,
  disconnectRequested,
  localVehicleOffered,
  messageFromServer,
  messageToServer,
  moveIntentChanged,
  playerConnected,
  playerDropped,
  playerLeft,
  playerReconnected,
  playersRendered,
  roomJoined,
  type ConnectionStatus,
  type ConnectionStatusPayload,
  type MoveCommand,
  type MoveIntent,
  type PlayerRef,
  type PlayerView,
  type PoseFields,
  type PredictedVehicle,
} from './events.ts';
export { cleanPlayerName, JOIN_ERROR_KEYS, JOIN_ERRORS, parseJoinOptions } from './join.ts';
export { MoveInput, PlayerState, WORLD_ROOM, WorldState, type JoinOptions } from './state.ts';
export { applyMoveInput, type MoverInput, type MoverPose } from './test-mover.ts';
