// Runs the real server (networking + passengers) and a real SDK client: passengers are synced,
// a player standing at a stop picks them up, and fare payment reaches the client.
import { Client, type Room } from '@colyseus/sdk';
import {
  configId,
  createConfigReader,
  createLogger,
  passengerBoarded,
  passengerFarePaid,
  passengersConfig,
  PHASE_CODES,
  WORLD_ROOM,
  type PassengerNpcConfig,
  type PassengersConfig,
  type PassengerState,
} from '@taxibe/shared';
import { loadConfig } from '@taxibe/shared/node';
import { schema, t } from '@colyseus/schema';
import { afterEach, describe, expect, it } from 'vitest';
import { defineServerModule, startServer, type RunningServer } from '../core/index.ts';
import { createNetworkingModule, worldFeatureRegistered } from '../networking/index.ts';
import passengersModule from './module.ts';

const quietLogger = createLogger({ scope: 'test', level: 'error', sink: () => {} });
const TEST_TIMEOUT_MS = 15_000;

interface PassengerRoomState {
  passengers?: Map<string, PassengerState>;
}

function waitFor(check: () => boolean, timeoutMs = 8000): Promise<void> {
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

let running: RunningServer | undefined;
const rooms: Room<unknown, PassengerRoomState>[] = [];

afterEach(async () => {
  for (const room of rooms.splice(0)) await room.leave(true).catch(() => undefined);
  await running?.stop();
  running = undefined;
});

async function start(
  npcs: Partial<PassengerNpcConfig>,
  extra = defineServerModule({ id: 'none' }),
) {
  const values = await loadConfig();
  const key = configId(passengersConfig.side, passengersConfig.domain);
  const current = values.get(key) as PassengersConfig;
  // These tests run on line 0-mena, whose first stop is the world origin where players spawn
  const standInBus = { ...current.npcs.standInBus, variantId: '0-mena', testCityRoute: false };
  values.set(key, { ...current, npcs: { ...current.npcs, standInBus, ...npcs } });
  let port = 0;
  const modules = [
    createNetworkingModule({ port: 0, onListening: (p) => (port = p) }),
    passengersModule,
    extra,
  ];
  running = await startServer({
    modules,
    env: { LOG_LEVEL: 'error' },
    config: createConfigReader(values),
    logger: quietLogger,
    handleSignals: false,
  });
  const client = new Client({ hostname: 'localhost', port, secure: false });
  const room = await client.joinOrCreate<PassengerRoomState>(WORLD_ROOM, { name: 'Rabe' });
  rooms.push(room);
  return room;
}

describe('passengers server', () => {
  it(
    'syncs waiting passengers, boards them on a player stopped at their stop, and syncs payment',
    async () => {
      const boarded: { roomId: string; passengerId: string }[] = [];
      const recorder = defineServerModule({
        id: 'recorder',
        init(ctx) {
          ctx.events.on(passengerBoarded, (e) => {
            boarded.push(e);
            // Like Crews (M8) will: collect the fare
            ctx.events.emit(passengerFarePaid, { roomId: e.roomId, passengerId: e.passengerId });
          });
        },
      });
      // Every passenger waits at a stop; players spawn at the world origin, the first stop
      const room = await start({ spawnEverySeconds: 0.2, atStopShare: 1 }, recorder);
      await waitFor(() => (room.state.passengers?.size ?? 0) > 0);
      await waitFor(() => boarded.length > 0);

      const riderId = boarded[0]!.passengerId;
      await waitFor(() => room.state.passengers?.get(riderId)?.paid === true);
      const rider = room.state.passengers!.get(riderId)!;
      expect(rider.phase).toBe(PHASE_CODES.riding);
      expect(rider.busId).toBe(room.sessionId);
      expect(rider.variantId).toBe('0-mena');
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'refuses a world feature whose state field is already used',
    async () => {
      const clash = defineServerModule({
        id: 'clash',
        dependsOn: ['networking'],
        init(ctx) {
          ctx.events.emit(worldFeatureRegistered, {
            id: 'clash',
            stateFields: { passengers: t.map(schema({ a: t.string() }, 'Clash')) },
            create: () => ({}),
          });
        },
      });
      // Fails at server start, not when the first player joins
      await expect(start({}, clash)).rejects.toThrow(/state field "passengers" is already used/);
      expect(rooms).toHaveLength(0);
    },
    TEST_TIMEOUT_MS,
  );
});
