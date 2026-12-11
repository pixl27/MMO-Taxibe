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
import { followRiders, type WorldMovement, type WorldMovementFactory } from './world-movement.ts';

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
          send: (sessionId, type, payload) => this.clients.getById(sessionId)?.send(type, payload),
        }),
      );
      // Each feature's own client messages (rate-limited with all others by maxMessagesPerSecond)
      for (const feature of this.features) {
        for (const [type, handle] of Object.entries(feature.messages ?? {})) {
          this.onMessage(type, (client, payload: unknown) => {
            if (this.state.players.has(client.sessionId)) handle(client.sessionId, payload);
          });
        }
      }
      this.setFixedTimestep((step) => {
        this.commands.clear();
        for (const sessionId of this.state.players.keys()) {
          const command = this.inputs.get(sessionId).next();
          if (command) this.commands.set(sessionId, command);
        }
        for (const feature of this.features) feature.adjustCommands?.(this.commands);
        this.movement.step(step.dt, this.state.players, this.commands);
        followRiders(this.state.players);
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
      if (deps.features.some((feature) => feature.refusesJoin?.(join))) {
        throw new ServerError(JOIN_ERRORS.refused, 'join refused');
      }
      return join;
    }

    override onJoin(client: Client): void {
      const join = client.auth as JoinOptions;
      const player = new PlayerState();
      player.name = join.name;
      for (const feature of this.features) feature.playerJoining?.(client.sessionId, player, join);
      this.movement.join(client.sessionId, player, this.spawnCount++);
      this.state.players.set(client.sessionId, player);
      logger.info(`"${join.name}" joined (${this.clients.length}/${this.maxClients})`);
      events.emit(playerConnected, { sessionId: client.sessionId, name: join.name });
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
