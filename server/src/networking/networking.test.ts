// Runs the real Colyseus server on a free port and connects real SDK clients to it.
import { createServer } from 'node:net';
import { Client, CloseCode, Protocol, type Room } from '@colyseus/sdk';
import {
  configId,
  createConfigReader,
  createLogger,
  JOIN_ERRORS,
  MoveInput,
  playerConnected,
  playerDropped,
  playerLeft,
  playerReconnected,
  serverNetworkConfig,
  WORLD_ROOM,
  type ServerNetworkConfig,
  type WorldState,
} from '@taxibe/shared';
import { loadConfig } from '@taxibe/shared/node';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { defineServerModule, startServer, type RunningServer } from '../core/index.ts';
import { createNetworkingModule } from './module.ts';
import { worldFeatureRegistered } from './world-features.ts';

const quietLogger = createLogger({ scope: 'test', level: 'error', sink: () => {} });
const env = { LOG_LEVEL: 'error' as const };
const TEST_TIMEOUT_MS = 15_000;

let baseConfig: Map<string, unknown>;
beforeAll(async () => {
  baseConfig = await loadConfig();
});

function configWith(network: Partial<ServerNetworkConfig>) {
  const values = new Map(baseConfig);
  const key = configId(serverNetworkConfig.side, serverNetworkConfig.domain);
  values.set(key, { ...(values.get(key) as ServerNetworkConfig), ...network });
  return createConfigReader(values);
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, () => {
      const address = probe.address();
      probe.close(() => resolve(typeof address === 'object' && address ? address.port : 0));
    });
  });
}

function waitFor(check: () => boolean, timeoutMs = 5000): Promise<void> {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const poll = () => {
      if (check()) resolve();
      else if (Date.now() - started > timeoutMs) reject(new Error('timed out'));
      else setTimeout(poll, 20);
    };
    poll();
  });
}

interface TestServer {
  readonly server: RunningServer;
  readonly port: number;
  readonly events: string[];
}

let running: RunningServer | undefined;
const rooms: Room<unknown, WorldState>[] = [];

async function start(network: Partial<ServerNetworkConfig> = {}): Promise<TestServer> {
  const events: string[] = [];
  const recorder = defineServerModule({
    id: 'recorder',
    init(ctx) {
      ctx.events.on(playerConnected, ({ name }) => events.push(`connected ${name}`));
      ctx.events.on(playerDropped, ({ name }) => events.push(`dropped ${name}`));
      ctx.events.on(playerReconnected, ({ name }) => events.push(`reconnected ${name}`));
      ctx.events.on(playerLeft, ({ name }) => events.push(`left ${name}`));
    },
  });
  let port = 0;
  running = await startServer({
    modules: [createNetworkingModule({ port: 0, onListening: (p) => (port = p) }), recorder],
    env,
    config: configWith(network),
    logger: quietLogger,
    handleSignals: false,
  });
  return { server: running, port, events };
}

async function join(port: number, name: string): Promise<Room<unknown, WorldState>> {
  const client = new Client({ hostname: 'localhost', port, secure: false });
  const room = await client.joinOrCreate<WorldState>(WORLD_ROOM, { name });
  rooms.push(room);
  return room;
}

afterEach(async () => {
  for (const room of rooms.splice(0)) await room.leave(true).catch(() => undefined);
  await running?.stop();
  running = undefined;
});

describe('networking server', () => {
  // Bug found while wiring it up: `onListening?.(await server.listen(port))` skipped listening
  // entirely when no onListening callback was given, so the real server never opened its port.
  it(
    'listens on the configured port without an onListening callback',
    async () => {
      const port = await freePort();
      running = await startServer({
        modules: [createNetworkingModule({ port })],
        env,
        config: configWith({}),
        logger: quietLogger,
        handleSignals: false,
      });
      const room = await join(port, 'Rabe');
      expect(room.sessionId).toBeTypeOf('string');
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'refuses invalid names with the invalid-name code',
    async () => {
      const { port } = await start();
      await expect(join(port, '‮evil')).rejects.toMatchObject({
        code: JOIN_ERRORS.invalidName,
      });
    },
    TEST_TIMEOUT_MS,
  );

  it(
    "lets a world feature replace a player's input for the step",
    async () => {
      // E.g. Crews stopping a dropped driver's bus; here: full throttle for a player who sends nothing
      const pusher = defineServerModule({
        id: 'pusher',
        dependsOn: ['networking'],
        init(ctx) {
          ctx.events.emit(worldFeatureRegistered, {
            id: 'pusher',
            create: () => ({
              adjustCommands(commands) {
                for (const id of commands.keys()) {
                  commands.set(id, { throttle: 1, steer: 0, handbrake: false, reset: false });
                }
              },
            }),
          });
        },
      });
      let port = 0;
      running = await startServer({
        modules: [createNetworkingModule({ port: 0, onListening: (p) => (port = p) }), pusher],
        env,
        config: configWith({}),
        logger: quietLogger,
        handleSignals: false,
      });
      const room = await join(port, 'Rabe');
      await waitFor(() => (room.state.players?.get(room.sessionId)?.z ?? 0) > 1);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'moves players from their inputs, on the server',
    async () => {
      const { port, events } = await start();
      const room = await join(port, 'Rabe');
      await waitFor(() => room.state.players?.get(room.sessionId) !== undefined);
      expect(events).toEqual(['connected Rabe']);
      const input = room.input({ type: MoveInput, mode: 'reliable' });
      const sender = setInterval(() => {
        input.data.throttle = 1;
        input.data.steer = 0;
        input.send();
      }, 30);
      try {
        await waitFor(() => (room.state.players.get(room.sessionId)?.z ?? 0) > 1);
      } finally {
        clearInterval(sender);
      }
      const me = room.state.players.get(room.sessionId)!;
      expect(me.x).toBe(0);
      expect(me.heading).toBe(0);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'holds the seat of a dropped player and gives it back on reconnect',
    async () => {
      const { port, events } = await start();
      const watcher = await join(port, 'Soa');
      const room = await join(port, 'Rabe');
      room.reconnection.minUptime = 0;
      await waitFor(() => watcher.state.players?.size === 2);
      room.connection.close(CloseCode.MAY_TRY_RECONNECT);
      await waitFor(() => events.includes('dropped Rabe'));
      await waitFor(() => watcher.state.players.get(room.sessionId)?.connected === false);
      await waitFor(() => events.includes('reconnected Rabe'));
      await waitFor(() => watcher.state.players.get(room.sessionId)?.connected === true);
      await room.leave(true);
      await waitFor(() => events.includes('left Rabe'));
      await waitFor(() => watcher.state.players.size === 1);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'removes a dropped player who does not come back in time',
    async () => {
      const { port, events } = await start({ reconnectSeconds: 1 });
      const watcher = await join(port, 'Soa');
      const room = await join(port, 'Rabe');
      room.reconnection.enabled = false;
      await waitFor(() => watcher.state.players?.size === 2);
      room.connection.close(CloseCode.MAY_TRY_RECONNECT);
      await waitFor(() => events.includes('dropped Rabe'));
      await waitFor(() => events.includes('left Rabe'));
      expect(events).not.toContain('reconnected Rabe');
      await waitFor(() => watcher.state.players.size === 1);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'disconnects a client that sends too many messages',
    async () => {
      const { port, events } = await start({ maxMessagesPerSecond: 5 });
      const room = await join(port, 'Rabe');
      room.reconnection.enabled = false;
      const input = room.input({ type: MoveInput, mode: 'reliable' });
      for (let i = 0; i < 50; i++) input.send();
      await waitFor(() => events.some((e) => e === 'dropped Rabe' || e === 'left Rabe'));
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'disconnects a client that sends an oversized message',
    async () => {
      const { port, events } = await start({ maxMessageBytes: 256 });
      const room = await join(port, 'Rabe');
      room.reconnection.enabled = false;
      // A ping (a message the room always accepts) padded to a given size
      const ping = (bytes: number) => {
        const message = new Uint8Array(bytes);
        message[0] = Protocol.PING;
        room.connection.send(message);
      };
      ping(200);
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(events).toEqual(['connected Rabe']);
      ping(1000);
      await waitFor(() => events.some((e) => e === 'dropped Rabe' || e === 'left Rabe'));
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'opens another copy of the room once maxPlayers is reached',
    async () => {
      const { port } = await start({ maxPlayers: 1 });
      const first = await join(port, 'Rabe');
      const second = await join(port, 'Soa');
      expect(second.roomId).not.toBe(first.roomId);
    },
    TEST_TIMEOUT_MS,
  );
});
