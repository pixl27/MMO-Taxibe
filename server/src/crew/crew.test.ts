// Runs the real server (networking, crews, passengers, optionally the receveur) with real SDK
// clients: drivers get buses, a receveur takes a seat and rides along, the seat rules hold, a bus
// without a receveur collects fares on boarding, the disconnect rules (design notes 1.6), and the
// game works without the receveur module.
import { Client, CloseCode, type Room } from '@colyseus/sdk';
import {
  busEmptied,
  configId,
  createConfigReader,
  createLogger,
  CREW_MESSAGES,
  crewServerConfig,
  passengerRefunded,
  passengersConfig,
  type CrewServerConfig,
  WORLD_ROOM,
  type BusState,
  type PassengersConfig,
  type PassengerState,
  type PlayerState,
} from '@taxibe/shared';
import { loadConfig } from '@taxibe/shared/node';
import { afterEach, describe, expect, it } from 'vitest';
import {
  defineServerModule,
  startServer,
  type RunningServer,
  type ServerModule,
} from '../core/index.ts';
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

/** What the server's modules said, for the disconnect tests. */
const heard = { emptied: [] as string[], refunded: [] as string[] };
const probe = defineServerModule({
  id: 'probe',
  init(context) {
    context.events.on(busEmptied, ({ busId }) => heard.emptied.push(busId));
    context.events.on(passengerRefunded, ({ passengerId }) => heard.refunded.push(passengerId));
  },
});

async function start(
  options: {
    receveur?: boolean;
    passengers?: boolean;
    /** Most people waiting at once (many: riders keep coming). */
    waiting?: number;
    graceSeconds?: number;
  } = {},
) {
  heard.emptied.length = 0;
  heard.refunded.length = 0;
  const values = await loadConfig();
  const crewKey = configId(crewServerConfig.side, crewServerConfig.domain);
  const crew = values.get(crewKey) as CrewServerConfig;
  values.set(crewKey, {
    ...crew,
    emptyBusGraceSeconds: options.graceSeconds ?? crew.emptyBusGraceSeconds,
  });
  const key = configId(passengersConfig.side, passengersConfig.domain);
  const current = values.get(key) as PassengersConfig;
  // Line 0-mena: its first stop is the world origin, where the first player (a dot) stands
  values.set(key, {
    ...current,
    npcs: {
      ...current.npcs,
      spawnEverySeconds: 0.2,
      maxWaitingPerVariant: options.waiting ?? current.npcs.maxWaitingPerVariant,
      atStopShare: 1,
      standInBus: {
        ...current.npcs.standInBus,
        variantId: '0-mena',
        testCityRoute: false,
      },
    },
  });
  let port = 0;
  const modules: ServerModule[] = [
    createNetworkingModule({ port: 0, onListening: (p) => (port = p) }),
    crewModule,
    probe,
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
    // Many waiting (the van holds its interior's places), so riders keep coming after the
    // receveur sits down
    const join = await start({ passengers: true, waiting: 60 });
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

  it(
    "stops a dropped driver's bus, then empties it with refunds once the grace period ends",
    async () => {
      const join = await start({ passengers: true, graceSeconds: 0.6 });
      const watcher = await join('Soa', { role: 'receveur' });
      const driver = await join('Rabe');
      driver.reconnection.enabled = false;
      const busId = driver.sessionId;
      const riders = () =>
        [...(watcher.state.passengers?.entries() ?? [])].filter(([, p]) => p.busId === busId);
      // Alone, the bus collects fares as riders board
      await waitFor(() => riders().some(([, p]) => p.paid));

      driver.connection.close(CloseCode.MAY_TRY_RECONNECT);
      await waitFor(() => watcher.state.players?.get(busId)?.connected === false);
      const paidAtDrop = riders()
        .filter(([, p]) => p.paid)
        .map(([id]) => id);
      await waitFor(() => heard.emptied.includes(busId));
      await waitFor(() => riders().length === 0);
      // Every rider who had paid got their fare back (riders were paying up to the drop)
      expect(heard.refunded).toEqual(expect.arrayContaining(paidAtDrop));
      // Nobody boards while the driver is away, and it is emptied once
      await new Promise((resolve) => setTimeout(resolve, 800));
      expect(riders()).toHaveLength(0);
      expect(heard.emptied).toEqual([busId]);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'gives the run back to a driver who reconnects within the grace period',
    async () => {
      const join = await start({ passengers: true, graceSeconds: 1.5 });
      const watcher = await join('Soa', { role: 'receveur' });
      const driver = await join('Rabe');
      driver.reconnection.minUptime = 0;
      const busId = driver.sessionId;
      await waitFor(() =>
        [...(watcher.state.passengers?.values() ?? [])].some((p) => p.busId === busId),
      );
      driver.connection.close(CloseCode.MAY_TRY_RECONNECT);
      await waitFor(() => watcher.state.players?.get(busId)?.connected === false);
      await waitFor(() => watcher.state.players?.get(busId)?.connected === true);
      // Well past the grace period: still not emptied, riders still aboard
      await new Promise((resolve) => setTimeout(resolve, 2000));
      expect(heard.emptied).toEqual([]);
      expect([...watcher.state.passengers!.values()].some((p) => p.busId === busId)).toBe(true);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'collects fares on boarding while the receveur is dropped, by hand again once back',
    async () => {
      const join = await start();
      const driver = await join('Rabe');
      const receveur = await join('Koto', { role: 'receveur' });
      receveur.reconnection.minUptime = 0;
      receveur.send(CREW_MESSAGES.takeSeat, { busId: driver.sessionId });
      const bus = () => driver.state.buses?.get(driver.sessionId);
      await waitFor(() => bus()?.collectsOnBoarding === false);
      receveur.connection.close(CloseCode.MAY_TRY_RECONNECT);
      await waitFor(() => bus()?.collectsOnBoarding === true);
      await waitFor(() => driver.state.players?.get(receveur.sessionId)?.connected === true);
      await waitFor(() => bus()?.collectsOnBoarding === false);
      expect(bus()?.crew.get('receveur')).toBe(receveur.sessionId);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'empties the bus with refunds when its driver leaves the game',
    async () => {
      const join = await start({ passengers: true });
      const watcher = await join('Soa', { role: 'receveur' });
      const driver = await join('Rabe');
      const busId = driver.sessionId;
      await waitFor(() =>
        [...(watcher.state.passengers?.values() ?? [])].some((p) => p.busId === busId && p.paid),
      );
      await driver.leave(true);
      await waitFor(() => heard.emptied.includes(busId));
      expect(heard.refunded.length).toBeGreaterThan(0);
    },
    TEST_TIMEOUT_MS,
  );
});
