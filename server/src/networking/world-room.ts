// The test room (M5): players join with a name, send one input per fixed step, and the server
// moves them (authoritative). Clients predict their own player and interpolate the others.
// Dependencies come in through a closure, never through room options: Colyseus merges the
// client's join options into onCreate's options, so a client could otherwise override them.
import { Room, ServerError, type Client } from '@colyseus/core';
import { schema, t } from '@colyseus/schema';
import {
  JOIN_ERRORS,
  MS_PER_SECOND,
  MoveInput,
  parseJoinOptions,
  playerConnected,
  playerDropped,
  playerLeft,
  playerReconnected,
  PlayerState,
  WorldState,
  type EventBus,
  type JoinOptions,
  type Logger,
  type MoveCommand,
  type Rng,
  type ServerNetworkConfig,
} from '@taxibe/shared';
import type { WorldFeature, WorldFeatureInstance } from './world-features.ts';
import type { WorldMovement, WorldMovementFactory } from './world-movement.ts';

export interface WorldRoomDependencies {
  readonly network: ServerNetworkConfig;
  /** How players move (registered by driving, or the test mover). Read when a room opens. */
  readonly movement: () => WorldMovementFactory;
  readonly events: EventBus;
  readonly logger: Logger;
  /** Seeded random numbers; each room gets its own fork. */
  readonly rng: Rng;
  /** Features registered by other modules. Read when the first room opens. */
  readonly features: readonly WorldFeature[];
  /** The state class with the features' fields (see createWorldStateClass). */
  readonly stateClass: () => typeof WorldState;
}

const BASE_FIELDS = ['players'];

/** The world state with every feature's fields added. Throws if two use the same field. */
export function createWorldStateClass(features: readonly WorldFeature[]): typeof WorldState {
  if (features.every((f) => !f.stateFields)) return WorldState;
  const fields: Record<string, unknown> = { players: t.map(PlayerState) };
  for (const feature of features) {
    for (const [name, field] of Object.entries(feature.stateFields ?? {})) {
      if (name in fields || BASE_FIELDS.includes(name)) {
        throw new Error(`World feature "${feature.id}": state field "${name}" is already used`);
      }
      fields[name] = field;
    }
  }
  return schema(
    fields as Parameters<typeof schema>[0],
    'WorldState',
  ) as unknown as typeof WorldState;
}

type WorldRoomOptions = { state: WorldState; input: MoveInput };

export function createWorldRoom(deps: WorldRoomDependencies) {
  const { network, events, logger } = deps;
  let roomsCreated = 0;

  return class WorldRoom extends Room<WorldRoomOptions> {
    override maxClients = network.maxPlayers;
    override patchRate = MS_PER_SECOND / network.patchesPerSecond;
    override maxMessagesPerSecond = network.maxMessagesPerSecond;
    override state = new (deps.stateClass())();
    private features: WorldFeatureInstance[] = [];
    private movement!: WorldMovement;
    /** This step's input per player, reused every step. */
    private readonly commands = new Map<string, MoveCommand>();
    /** Spawn slots handed out so far. */
    private spawnCount = 0;

    override inputs = this.defineInput(MoveInput, {
      bufferMaxSize: network.inputBufferSize,
      // Never trust the wire: out-of-range or NaN axes become legal values
      sanitize: { throttle: [-1, 1], steer: [-1, 1] },
      // No input this step (lag, dropped player): stand still
      idle: true,
    });

    override onCreate(): void {
      // Seeded per room, in creation order (rule 12)
      const roomRng = deps.rng.fork(`room${roomsCreated++}`);
      const movement = deps.movement();
      this.movement = movement.create({ roomId: this.roomId, logger: logger.child(movement.id) });
      this.features = deps.features.map((feature) =>
        feature.create({
          roomId: this.roomId,
          state: this.state as unknown as Record<string, unknown>,
          players: this.state.players,
          rng: roomRng.fork(feature.id),
          logger: logger.child(feature.id),
        }),
      );
      this.setFixedTimestep((step) => {
        this.commands.clear();
        for (const sessionId of this.state.players.keys()) {
          const command = this.inputs.get(sessionId).next();
          if (command) this.commands.set(sessionId, command);
        }
        this.movement.step(step.dt, this.state.players, this.commands);
        for (const feature of this.features) feature.step?.(step.dt);
      }, network.ticksPerSecond);
    }

    override onDispose(): void {
      for (const feature of this.features) feature.dispose?.();
      this.movement.dispose();
    }

    override onAuth(_client: Client, options: unknown): JoinOptions {
      const join = parseJoinOptions(options, network.playerName);
      if (!join) throw new ServerError(JOIN_ERRORS.invalidName, 'invalid player name');
      return join;
    }

    override onJoin(client: Client): void {
      const { name } = client.auth as JoinOptions;
      const player = new PlayerState();
      player.name = name;
      this.movement.join(client.sessionId, player, this.spawnCount++);
      this.state.players.set(client.sessionId, player);
      logger.info(`"${name}" joined (${this.clients.length}/${this.maxClients})`);
      events.emit(playerConnected, { sessionId: client.sessionId, name });
    }

    override onDrop(client: Client): void {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      player.connected = false;
      logger.info(`"${player.name}" dropped, seat held ${network.reconnectSeconds} s`);
      events.emit(playerDropped, { sessionId: client.sessionId, name: player.name });
      this.allowReconnection(client, network.reconnectSeconds);
    }

    override onReconnect(client: Client): void {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      player.connected = true;
      logger.info(`"${player.name}" reconnected`);
      events.emit(playerReconnected, { sessionId: client.sessionId, name: player.name });
    }

    override onLeave(client: Client): void {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      this.state.players.delete(client.sessionId);
      this.movement.leave(client.sessionId);
      for (const feature of this.features) feature.playerLeft?.(client.sessionId);
      logger.info(`"${player.name}" left`);
      events.emit(playerLeft, { sessionId: client.sessionId, name: player.name });
    }
  };
}
