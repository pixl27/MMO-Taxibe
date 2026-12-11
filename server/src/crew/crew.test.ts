// Runs the real server (networking, crews, passengers, optionally the receveur) with real SDK
// clients: drivers get buses, a receveur takes a seat and rides along, the seat rules hold, a bus
// without a receveur collects fares on boarding, and the game works without the receveur module.
import { Client, type Room } from '@colyseus/sdk';
import {
  configId,
  createConfigReader,
  createLogger,
  CREW_MESSAGES,
  passengersConfig,
  WORLD_ROOM,
  type BusState,
  type PassengersConfig,
  type PassengerState,
  type PlayerState,
} from '@taxibe/shared';
import { loadConfig } from '@taxibe/shared/node';
import { afterEach, describe, expect, it } from 'vitest';
import { startServer, type RunningServer, type ServerModule } from '../core/index.ts';
import { createNetworkingModule } from '../networking/index.ts';
import passengersModule from '../passengers/module.ts';
import receveurModule from '../receveur/module.ts';
import crewModule from './module.ts';

const quietLogger = createLogger({ scope: 'test', level: 'error', sink: () => {} });
const TEST_TIMEOUT_MS = 15_000;

interface CrewRoomState {
  players?: Map<string, PlayerState>;
  buses?: Map<string, BusState>;
  passengers?: Map<string, PassengerState>;
}
type CrewRoom = Room<unknown, CrewRoomState>;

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
const rooms: CrewRoom[] = [];

afterEach(async () => {
  for (const room of rooms.splice(0)) await room.leave(true).catch(() => undefined);
  await running?.stop();
  running = undefined;
});

async function start(
  options: { receveur?: boolean; passengers?: boolean; capacity?: number } = {},
) {
  const values = await loadConfig();
  const key = configId(passengersConfig.side, passengersConfig.domain);
  const current = values.get(key) as PassengersConfig;
  // Line 0-mena: its first stop is the world origin, where the first player (a dot) stands
  values.set(key, {
    ...current,
    npcs: {
      ...current.npcs,
      spawnEverySeconds: 0.2,
      maxWaitingPerVariant: options.capacity ?? current.npcs.maxWaitingPerVariant,
      atStopShare: 1,
      standInBus: {
        ...current.npcs.standInBus,
        variantId: '0-mena',
        testCityRoute: false,
        capacity: options.capacity ?? current.npcs.standInBus.capacity,
      },
    },
  });
  let port = 0;
  const modules: ServerModule[] = [
    createNetworkingModule({ port: 0, onListening: (p) => (port = p) }),
    crewModule,
  ];
  if (options.receveur !== false) modules.push(receveurModule);
  if (options.passengers) modules.push(passengersModule);
  running = await startServer({
    modules,
    env: { LOG_LEVEL: 'error' },
    config: createConfigReader(values),
    logger: quietLogger,
    handleSignals: false,
  });
  const client = new Client({ hostname: 'localhost', port, secure: false });
  return async (name: string, crew?: unknown): Promise<CrewRoom> => {
    const room = await client.joinOrCreate<CrewRoomState>(WORLD_ROOM, { name, crew });
    rooms.push(room);
    return room;
  };
}

describe('crews server', () => {
  it(
    'gives a driver a bus, and seats a receveur who then rides along',
    async () => {
      const join = await start();
      const driver = await join('Rabe');
      await waitFor(() => driver.state.buses?.get(driver.sessionId) !== undefined);
      const bus = driver.state.buses!.get(driver.sessionId)!;
      expect(bus.vehicleId).toBe('van');
      expect(bus.crew.get('driver')).toBe(driver.sessionId);
      expect(bus.collectsOnBoarding).toBe(true);

      const receveur = await join('Koto', { role: 'receveur' });
      await waitFor(() => receveur.state.players?.get(receveur.sessionId) !== undefined);
      expect(receveur.state.players!.get(receveur.sessionId)!.hasVehicle).toBe(false);
      expect(receveur.state.buses!.size).toBe(1); // no bus of their own

      receveur.send(CREW_MESSAGES.takeSeat, { busId: driver.sessionId });
      await waitFor(() => bus.crew.get('receveur') === receveur.sessionId);
      expect(bus.collectsOnBoarding).toBe(false);
      const me = () => receveur.state.players!.get(receveur.sessionId)!;
      await waitFor(() => me().ridesWith === driver.sessionId);
      // The receveur is where the bus is
      const drivenBus = receveur.state.players!.get(driver.sessionId)!;
      await waitFor(() => me().x === drivenBus.x && me().z === drivenBus.z);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'refuses a taken seat, and frees the receveur when the driver leaves',
    async () => {
      const join = await start();
      const driver = await join('Rabe');
      const first = await join('Koto', { role: 'receveur' });
      const second = await join('Bema', { role: 'receveur' });
      const refused: unknown[] = [];
      second.onMessage(CREW_MESSAGES.seatRefused, (message) => refused.push(message));

      first.send(CREW_MESSAGES.takeSeat, { busId: driver.sessionId });
      await waitFor(
        () => first.state.buses?.get(driver.sessionId)?.crew.get('receveur') !== undefined,
      );
      second.send(CREW_MESSAGES.takeSeat, { busId: driver.sessionId });
      second.send(CREW_MESSAGES.takeSeat, { busId: 'no-such-bus' });
      await waitFor(() => refused.length === 2);
      expect(refused).toEqual([{ busId: driver.sessionId }, { busId: 'no-such-bus' }]);

      await driver.leave(true);
      await waitFor(() => first.state.buses?.size === 0);
      await waitFor(() => first.state.players?.get(first.sessionId)?.ridesWith === '');
    },
    TEST_TIMEOUT_MS,
  );

  it('collects fares on boarding only while no receveur is aboard', async () => {
    // A big bus and many waiting, so riders keep coming after the receveur sits down
    const join = await start({ passengers: true, capacity: 60 });
    const driver = await join('Rabe');
    // Alone: riders pay as they board
    await waitFor(() =>
      [...(driver.state.passengers?.values() ?? [])].some((p) => p.busId !== '' && p.paid),
    );
    // With a receveur aboard, new riders stay unpaid until collected by hand
    const receveur = await join('Koto', { role: 'receveur' });
    receveur.send(CREW_MESSAGES.takeSeat, { busId: driver.sessionId });
    await waitFor(() => driver.state.buses?.get(driver.sessionId)?.collectsOnBoarding === false);
    const before = new Set(driver.state.passengers!.keys());
    await waitFor(
      () =>
        [...driver.state.passengers!.entries()].some(
          ([id, p]) => !before.has(id) && p.busId === driver.sessionId,
        ),
      10_000,
    );
    const newRiders = [...driver.state.passengers!.entries()].filter(
      ([id, p]) => !before.has(id) && p.busId === driver.sessionId,
    );
    expect(newRiders.every(([, p]) => !p.paid)).toBe(true);
  }, 20_000);

  it(
    'works with drivers only: without the receveur module, that role is refused',
    async () => {
      const join = await start({ receveur: false });
      const driver = await join('Rabe', { role: 'driver' });
      await waitFor(() => driver.state.buses?.get(driver.sessionId) !== undefined);
      await expect(join('Koto', { role: 'receveur' })).rejects.toThrow();
      await expect(join('Bema', { role: 'boss' })).rejects.toThrow();
    },
    TEST_TIMEOUT_MS,
  );
});
