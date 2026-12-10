// The test room (M5): players join with a name, send one input per fixed step, and the server
// moves them (authoritative). Clients predict their own player and interpolate the others.
// Dependencies come in through a closure, never through room options: Colyseus merges the
// client's join options into onCreate's options, so a client could otherwise override them.
import { Room, ServerError, type Client } from '@colyseus/core';
import {
  applyMoveInput,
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
  type ClientNetworkConfig,
  type EventBus,
  type JoinOptions,
  type Logger,
  type ServerNetworkConfig,
} from '@taxibe/shared';

export interface WorldRoomDependencies {
  readonly network: ServerNetworkConfig;
  readonly mover: ClientNetworkConfig['testMover'];
  readonly events: EventBus;
  readonly logger: Logger;
}

type WorldRoomOptions = { state: WorldState; input: MoveInput };

export function createWorldRoom(deps: WorldRoomDependencies) {
  const { network, mover, events, logger } = deps;

  return class WorldRoom extends Room<WorldRoomOptions> {
    override maxClients = network.maxPlayers;
    override patchRate = MS_PER_SECOND / network.patchesPerSecond;
    override maxMessagesPerSecond = network.maxMessagesPerSecond;
    override state = new WorldState();
    /** Spawn slots handed out so far (the test room spreads players along a line). */
    private spawnCount = 0;

    override inputs = this.defineInput(MoveInput, {
      bufferMaxSize: network.inputBufferSize,
      // Never trust the wire: out-of-range or NaN axes become legal values
      sanitize: { throttle: [-1, 1], steer: [-1, 1] },
      // No input this step (lag, dropped player): stand still
      idle: true,
    });

    override onCreate(): void {
      this.setFixedTimestep((step) => {
        for (const [sessionId, player] of this.state.players) {
          const command = this.inputs.get(sessionId).next();
          if (command) applyMoveInput(player, command, step.dt, mover);
        }
      }, network.ticksPerSecond);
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
      player.x = this.spawnCount * network.spawnSpacingMeters;
      this.spawnCount++;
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
      logger.info(`"${player.name}" left`);
      events.emit(playerLeft, { sessionId: client.sessionId, name: player.name });
    }
  };
}
