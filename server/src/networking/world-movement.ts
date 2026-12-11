// World movement: how players move in the world room, pluggable so Networking does not depend on
// driving. Without one registered, players are the test-mover dot (shared/networking). Driving
// emits `worldMovementRegistered` in its init() to run real vehicles instead (one per room).
//   join()  → place a new player (write their state fields); a player with hasVehicle false
//             gets no vehicle: the room moves them with the vehicle they ride in (ridesWith)
//   step()  → one server step: apply this step's input of every player, update their fields
//   leave() → a player left for good
import {
  applyMoveInput,
  defineEvent,
  type ClientNetworkConfig,
  type Logger,
  type MoveCommand,
  type PlayerState,
  type ServerNetworkConfig,
} from '@taxibe/shared';

export interface WorldMovementContext {
  readonly roomId: string;
  readonly logger: Logger;
}

export interface WorldMovement {
  /** `slot` counts the players who joined this room so far (0 for the first). */
  join(sessionId: string, player: PlayerState, slot: number): void;
  /**
   * One server step of `dtSeconds`. `commands` has the input received for this step; a player
   * without one sent nothing in time (lag).
   */
  step(
    dtSeconds: number,
    players: ReadonlyMap<string, PlayerState>,
    commands: ReadonlyMap<string, MoveCommand>,
  ): void;
  leave(sessionId: string): void;
  dispose(): void;
}

export interface WorldMovementFactory {
  readonly id: string;
  create(context: WorldMovementContext): WorldMovement;
}

export const worldMovementRegistered = defineEvent<WorldMovementFactory>(
  'networking.worldMovementRegistered',
);

/** Pose fields a rider copies from the vehicle they ride in. */
const POSE_FIELDS = [
  'x',
  'y',
  'z',
  'heading',
  'qx',
  'qy',
  'qz',
  'qw',
  'vx',
  'vy',
  'vz',
  'wx',
  'wy',
  'wz',
  'steer',
] as const;

/**
 * Moves every rider with the vehicle they ride in (after the vehicles moved). A rider whose
 * vehicle is gone keeps their last pose.
 */
export function followRiders(players: ReadonlyMap<string, PlayerState>): void {
  for (const rider of players.values()) {
    if (rider.ridesWith === '') continue;
    const vehicle = players.get(rider.ridesWith);
    if (!vehicle || !vehicle.hasVehicle) continue;
    for (const field of POSE_FIELDS) rider[field] = vehicle[field];
  }
}

/** The default: the test-mover dot, spread along a line at spawn. */
export function testMoverMovement(
  network: ServerNetworkConfig,
  mover: ClientNetworkConfig['testMover'],
): WorldMovementFactory {
  return {
    id: 'test-mover',
    create: () => ({
      join(_sessionId, player, slot) {
        player.x = slot * network.spawnSpacingMeters;
      },
      step(dtSeconds, players, commands) {
        for (const [sessionId, player] of players) {
          if (!player.hasVehicle) continue;
          const command = commands.get(sessionId);
          if (command) applyMoveInput(player, command, dtSeconds, mover);
        }
      },
      leave() {},
      dispose() {},
    }),
  };
}
