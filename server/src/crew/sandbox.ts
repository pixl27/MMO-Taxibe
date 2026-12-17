// Crews sandbox (M8): plays the crew cases with scripted players instead of real ones, through the
// real server (networking, crews, receveur, passengers) running in this process, and prints a
// timeline of what happens: roles and seats, who collects fares, a receveur dropping, a driver
// dropping and coming back, a driver away past the grace period (bus emptied, fares refunded).
// Run: pnpm --filter @taxibe/server sandbox:crew            (every scenario)
//      pnpm --filter @taxibe/server sandbox:crew -- drop     (scenarios whose name contains "drop")
// The grace period is shortened below so the run takes seconds; the rest is the real config.
import { Client, CloseCode, type Room } from '@colyseus/sdk';
import {
  busEmptied,
  configId,
  createConfigReader,
  createLogger,
  CREW_MESSAGES,
  crewMemberJoined,
  crewMemberLeft,
  crewServerConfig,
  passengerBoarded,
  passengerRefunded,
  passengersConfig,
  WORLD_ROOM,
  type BusState,
  type CrewServerConfig,
  type PassengersConfig,
  type PassengerState,
  type PlayerState,
} from '@taxibe/shared';
import { loadConfig } from '@taxibe/shared/node';
import { defineServerModule, startServer, type RunningServer } from '../core/index.ts';
import { createNetworkingModule } from '../networking/index.ts';
import passengersModule from '../passengers/module.ts';
import receveurModule from '../receveur/module.ts';
import crewModule from './module.ts';

// Sandbox settings (developer script, not game values)
/** Instead of server/crew.json's emptyBusGraceSeconds, so a scenario takes seconds. */
const GRACE_SECONDS = 3;
/** Passengers appear this often (seconds), all at the stop where the bus stands. */
const SPAWN_EVERY_SECONDS = 0.3;
/** Line 0-mena's first stop is the world origin, where players start. */
const VARIANT_ID = '0-mena';
const POLL_MS = 20;
const WAIT_MS = 10_000;
const AWAY_MS = 1200;
const MS_PER_SECOND = 1000;

interface CrewRoomState {
  players?: Map<string, PlayerState>;
  buses?: Map<string, BusState>;
  passengers?: Map<string, PassengerState>;
}
type CrewRoom = Room<unknown, CrewRoomState>;

let started = 0;
/** False while a scenario's server shuts down, so the teardown isn't narrated. */
let narrating = false;
const names = new Map<string, string>();
const who = (sessionId: string) => names.get(sessionId) ?? sessionId;
const log = (text: string) =>
  narrating &&
  console.log(`  [${((Date.now() - started) / MS_PER_SECOND).toFixed(1).padStart(5)} s] ${text}`);

/** Prints what the server's modules announce. */
const narrator = defineServerModule({
  id: 'sandbox-narrator',
  init(context) {
    context.events.on(crewMemberJoined, ({ sessionId, name, role, busId }) => {
      names.set(sessionId, name);
      log(`server: ${name} joined the bus of ${who(busId)} as ${role}`);
    });
    context.events.on(crewMemberLeft, ({ sessionId, role, busId }) =>
      log(`server: ${who(sessionId)} left the bus of ${who(busId)} (${role})`),
    );
    context.events.on(passengerBoarded, ({ passengerId, busId, fare }) =>
      log(`server: ${passengerId} boarded the bus of ${who(busId)} (fare ${fare} Ar)`),
    );
    context.events.on(busEmptied, ({ busId }) =>
      log(`server: the bus of ${who(busId)} is emptied`),
    );
    context.events.on(passengerRefunded, ({ passengerId, fare }) =>
      log(`server: ${passengerId} refunded ${fare} Ar`),
    );
  },
});

function waitFor(check: () => boolean, what: string): Promise<void> {
  const since = Date.now();
  return new Promise((resolve, reject) => {
    const poll = () => {
      if (check()) resolve();
      else if (Date.now() - since > WAIT_MS) reject(new Error(`timed out waiting: ${what}`));
      else setTimeout(poll, POLL_MS);
    };
    poll();
  });
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function startSandboxServer(): Promise<{
  running: RunningServer;
  join: (name: string, crew?: unknown) => Promise<CrewRoom>;
  rooms: CrewRoom[];
}> {
  const values = await loadConfig();
  const crewKey = configId(crewServerConfig.side, crewServerConfig.domain);
  const crew = values.get(crewKey) as CrewServerConfig;
  values.set(crewKey, { ...crew, emptyBusGraceSeconds: GRACE_SECONDS });
  const key = configId(passengersConfig.side, passengersConfig.domain);
  const current = values.get(key) as PassengersConfig;
  values.set(key, {
    ...current,
    npcs: {
      ...current.npcs,
      spawnEverySeconds: SPAWN_EVERY_SECONDS,
      atStopShare: 1,
      standInBus: { ...current.npcs.standInBus, variantId: VARIANT_ID, testCityRoute: false },
    },
  });
  let port = 0;
  const running = await startServer({
    modules: [
      createNetworkingModule({ port: 0, onListening: (p) => (port = p) }),
      crewModule,
      receveurModule,
      passengersModule,
      narrator,
    ],
    env: { LOG_LEVEL: 'error' },
    config: createConfigReader(values),
    logger: createLogger({ scope: 'sandbox', level: 'error' }),
    handleSignals: false,
  });
  const client = new Client({ hostname: 'localhost', port, secure: false });
  const rooms: CrewRoom[] = [];
  return {
    running,
    rooms,
    async join(name, crewChoice) {
      const room = await client.joinOrCreate<CrewRoomState>(WORLD_ROOM, { name, crew: crewChoice });
      names.set(room.sessionId, name);
      rooms.push(room);
      return room;
    },
  };
}

type Join = (name: string, crew?: unknown) => Promise<CrewRoom>;
const ridersOf = (room: CrewRoom, busId: string) =>
  [...(room.state.passengers?.values() ?? [])].filter((p) => p.busId === busId);
const describeLoad = (room: CrewRoom, busId: string) => {
  const riders = ridersOf(room, busId);
  return `${riders.length} riders, ${riders.filter((p) => p.paid).length} paid`;
};

const scenarios: { name: string; title: string; play: (join: Join) => Promise<void> }[] = [
  {
    name: 'seats',
    title: 'Roles and seats: a driver gets a bus, a receveur takes its seat, a second is refused',
    async play(join) {
      const driver = await join('Rabe');
      const busId = driver.sessionId;
      await waitFor(() => driver.state.buses?.get(busId) !== undefined, 'the bus');
      log(`Rabe (driver) has a bus: ${driver.state.buses!.get(busId)!.vehicleId}`);
      const koto = await join('Koto', { role: 'receveur' });
      koto.send(CREW_MESSAGES.takeSeat, { busId });
      await waitFor(() => driver.state.players?.get(koto.sessionId)?.ridesWith === busId, 'seat');
      log('Koto (receveur) took the seat and rides along with Rabe');
      const soa = await join('Soa', { role: 'receveur' });
      const refused = new Promise<unknown>((resolve) =>
        soa.onMessage(CREW_MESSAGES.seatRefused, resolve),
      );
      soa.send(CREW_MESSAGES.takeSeat, { busId });
      log(`Soa asked for the same seat: refused ${JSON.stringify(await refused)}`);
      koto.send(CREW_MESSAGES.leaveSeat, {});
      await waitFor(() => driver.state.players?.get(koto.sessionId)?.ridesWith === '', 'leave');
      log('Koto left the seat');
      await driver.leave(true);
      await waitFor(() => soa.state.buses?.get(busId) === undefined, 'bus removed');
      log('Rabe left the game: the bus is gone');
    },
  },
  {
    name: 'fares',
    title: 'Who collects: the bus alone, with a receveur, with the receveur dropped',
    async play(join) {
      const driver = await join('Rabe');
      const busId = driver.sessionId;
      const bus = () => driver.state.buses?.get(busId);
      await waitFor(() => ridersOf(driver, busId).some((p) => p.paid), 'a paid rider');
      log(`Alone, riders pay as they board: ${describeLoad(driver, busId)}`);
      const koto = await join('Koto', { role: 'receveur' });
      koto.reconnection.minUptime = 0;
      koto.send(CREW_MESSAGES.takeSeat, { busId });
      await waitFor(() => bus()?.collectsOnBoarding === false, 'collection by hand');
      const unpaidBefore = ridersOf(driver, busId).filter((p) => !p.paid).length;
      await waitFor(
        () => ridersOf(driver, busId).filter((p) => !p.paid).length > unpaidBefore,
        'an unpaid rider',
      );
      log(
        `With Koto aboard, new riders stay unpaid until he collects: ${describeLoad(driver, busId)}`,
      );
      koto.connection.close(CloseCode.MAY_TRY_RECONNECT);
      await waitFor(() => bus()?.collectsOnBoarding === true, 'collection on boarding');
      log('Koto dropped: the bus collects on boarding again');
      await waitFor(() => driver.state.players?.get(koto.sessionId)?.connected === true, 'back');
      await waitFor(() => bus()?.collectsOnBoarding === false, 'collection by hand again');
      log(`Koto is back: collection by hand again (${describeLoad(driver, busId)})`);
    },
  },
  {
    name: 'drop-back',
    title: `A driver drops and comes back within the grace period (${GRACE_SECONDS} s)`,
    async play(join) {
      const soa = await join('Soa', { role: 'receveur' });
      const driver = await join('Rabe');
      const busId = driver.sessionId;
      await waitFor(() => ridersOf(soa, busId).length > 0, 'riders');
      log(`Rabe's bus is working: ${describeLoad(soa, busId)}`);
      // Away a little while before the SDK reconnects
      driver.reconnection.minUptime = 0;
      driver.reconnection.minDelay = AWAY_MS;
      driver.connection.close(CloseCode.MAY_TRY_RECONNECT);
      await waitFor(() => soa.state.players?.get(busId)?.connected === false, 'dropped');
      log('Rabe dropped: the bus pulls over and takes no new riders');
      await waitFor(() => soa.state.players?.get(busId)?.connected === true, 'back');
      log(`Rabe is back in time: the run goes on (${describeLoad(soa, busId)})`);
      await pause(GRACE_SECONDS * MS_PER_SECOND);
      log(`Past the grace period: nothing emptied (${describeLoad(soa, busId)})`);
    },
  },
  {
    name: 'drop-away',
    title: `A driver stays away past the grace period (${GRACE_SECONDS} s)`,
    async play(join) {
      const soa = await join('Soa', { role: 'receveur' });
      const driver = await join('Rabe');
      driver.reconnection.enabled = false;
      const busId = driver.sessionId;
      await waitFor(() => ridersOf(soa, busId).some((p) => p.paid), 'a paid rider');
      log(`Rabe's bus is working: ${describeLoad(soa, busId)}`);
      driver.connection.close(CloseCode.MAY_TRY_RECONNECT);
      await waitFor(() => soa.state.players?.get(busId)?.connected === false, 'dropped');
      log(`Rabe dropped and doesn't come back: waiting ${GRACE_SECONDS} s`);
      await waitFor(() => ridersOf(soa, busId).length === 0, 'the bus emptied');
      log('The bus is empty; every rider who had paid got their fare back (above)');
    },
  },
];

const filter = process.argv.slice(2).find((arg) => !arg.startsWith('-'));
const chosen = scenarios.filter((s) => !filter || s.name.includes(filter));
if (chosen.length === 0) {
  console.log(
    `No scenario matches "${filter}". Scenarios: ${scenarios.map((s) => s.name).join(', ')}`,
  );
  process.exit(1);
}

let failed = 0;
for (const scenario of chosen) {
  console.log(`\n${scenario.name}: ${scenario.title}`);
  const server = await startSandboxServer();
  started = Date.now();
  narrating = true;
  try {
    await scenario.play(server.join);
  } catch (error) {
    failed++;
    log(`FAILED: ${(error as Error).message}`);
  }
  narrating = false;
  for (const room of server.rooms) await room.leave(true).catch(() => undefined);
  await server.running.stop();
  names.clear();
}
console.log(failed === 0 ? '\nAll scenarios played.' : `\n${failed} scenario(s) failed.`);
process.exit(failed === 0 ? 0 : 1);
