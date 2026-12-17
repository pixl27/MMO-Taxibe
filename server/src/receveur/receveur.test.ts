// Runs the real server (networking, crews, receveur) with SDK clients: a seated receveur appears
// in the bus at the interior's start, in first person; their pose is kept on the floor and to
// walking speed; only the bus's receveur moves it; leaving the seat removes them. The van's
// interior is a fixed copy (fixtures/van-interior.json), so the rules are tested apart from the
// real data, which changes with the bus interior editor.
import { Client, type Room } from '@colyseus/sdk';
import {
  configId,
  createLogger,
  CREW_MESSAGES,
  passengersConfig,
  receveurConfig,
  type PassengersConfig,
  type ReceveurConfig,
  type PassengerState,
  RECEVEUR_MESSAGES,
  WORLD_ROOM,
  type PlayerState,
  type ReceveurState,
  type VehicleInterior,
} from '@taxibe/shared';
import { loadConfig } from '@taxibe/shared/node';
import { createConfigReader } from '@taxibe/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { startServer, type RunningServer } from '../core/index.ts';
import crewModule from '../crew/module.ts';
import { createNetworkingModule } from '../networking/index.ts';
import passengersModule from '../passengers/module.ts';
import vanFile from './fixtures/van-interior.json' with { type: 'json' };
import { createReceveurModule } from './module.ts';

const van = vanFile as VehicleInterior;
const quietLogger = createLogger({ scope: 'test', level: 'error', sink: () => {} });
const TEST_TIMEOUT_MS = 15_000;

interface ReceveurRoomState {
  players?: Map<string, PlayerState>;
  receveurs?: Map<string, ReceveurState>;
  passengers?: Map<string, PassengerState>;
}
type ReceveurRoom = Room<unknown, ReceveurRoomState>;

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
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let running: RunningServer | undefined;
const rooms: ReceveurRoom[] = [];

afterEach(async () => {
  for (const room of rooms.splice(0)) await room.leave(true).catch(() => undefined);
  await running?.stop();
  running = undefined;
});

async function start(
  options: { passengers?: boolean; door?: Partial<ReceveurConfig['door']> } = {},
) {
  const values = await loadConfig();
  const receveurKey = configId(receveurConfig.side, receveurConfig.domain);
  const receveur = values.get(receveurKey) as ReceveurConfig;
  values.set(receveurKey, { ...receveur, door: { ...receveur.door, ...options.door } });
  const key = configId(passengersConfig.side, passengersConfig.domain);
  const current = values.get(key) as PassengersConfig;
  // Line 0-mena: its first stop is the world origin, where the first player (a dot) stands
  values.set(key, {
    ...current,
    npcs: {
      ...current.npcs,
      spawnEverySeconds: 0.2,
      atStopShare: 1,
      standInBus: { ...current.npcs.standInBus, variantId: '0-mena', testCityRoute: false },
    },
  });
  let port = 0;
  running = await startServer({
    modules: [
      createNetworkingModule({ port: 0, onListening: (p) => (port = p) }),
      crewModule,
      createReceveurModule({ interiors: [van] }),
      ...(options.passengers ? [passengersModule] : []),
    ],
    env: { LOG_LEVEL: 'error' },
    config: createConfigReader(values),
    logger: quietLogger,
    handleSignals: false,
  });
  const client = new Client({ hostname: 'localhost', port, secure: false });
  return async (name: string, crew?: unknown): Promise<ReceveurRoom> => {
    const room = await client.joinOrCreate<ReceveurRoomState>(WORLD_ROOM, { name, crew });
    rooms.push(room);
    return room;
  };
}

describe('receveur server', () => {
  it(
    'places a seated receveur in the bus and checks where they walk',
    async () => {
      const join = await start();
      const driver = await join('Rabe');
      const receveur = await join('Koto', { role: 'receveur' });
      const intruder = await join('Bema', { role: 'receveur' });
      await waitFor(() => receveur.state.players?.get(receveur.sessionId) !== undefined);
      receveur.send(CREW_MESSAGES.takeSeat, { busId: driver.sessionId });
      const entry = () => driver.state.receveurs?.get(driver.sessionId);
      await waitFor(() => entry() !== undefined);
      expect(entry()!.sessionId).toBe(receveur.sessionId);
      expect(entry()!.firstPerson).toBe(true);
      expect([entry()!.x, entry()!.z]).toEqual([
        expect.closeTo(van.receveurStart.position[0], 5),
        expect.closeTo(van.receveurStart.position[1], 5),
      ]);

      // A small step along the aisle is taken as sent
      const step = { x: van.receveurStart.position[0], z: van.receveurStart.position[1] - 0.3 };
      await pause(300);
      receveur.send(RECEVEUR_MESSAGES.pose, { ...step, yaw: 0.5, pitch: 0 });
      await waitFor(() => Math.abs(entry()!.z - step.z) < 1e-3);
      expect(entry()!.yaw).toBeCloseTo(0.5);

      // Through the wall: kept on the floor. A jump to the back: no farther than walking allows
      receveur.send(RECEVEUR_MESSAGES.pose, { x: 5, z: step.z, yaw: 0, pitch: 0 });
      receveur.send(RECEVEUR_MESSAGES.pose, { x: step.x, z: -2.6, yaw: 0, pitch: 0 });
      await pause(300);
      expect(entry()!.x).toBeLessThanOrEqual(-0.4 + 1e-3);
      expect(entry()!.z).toBeGreaterThan(-2.6);

      // Another player can't move or switch someone else's receveur
      const before = { x: entry()!.x, z: entry()!.z };
      intruder.send(RECEVEUR_MESSAGES.pose, { x: -0.6, z: 0.4, yaw: 0, pitch: 0 });
      intruder.send(RECEVEUR_MESSAGES.view, { firstPerson: false });
      await pause(300);
      expect({ x: entry()!.x, z: entry()!.z }).toEqual(before);
      expect(entry()!.firstPerson).toBe(true);

      // Their own view switch is taken; leaving the seat removes them from the bus
      receveur.send(RECEVEUR_MESSAGES.view, { firstPerson: false });
      await waitFor(() => entry()!.firstPerson === false);
      receveur.send(CREW_MESSAGES.leaveSeat, {});
      await waitFor(() => entry() === undefined);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    "collects a rider's fare by hand only within the rules",
    async () => {
      const join = await start({ passengers: true });
      const driver = await join('Rabe');
      const receveur = await join('Koto', { role: 'receveur' });
      const refusals: unknown[] = [];
      receveur.onMessage(RECEVEUR_MESSAGES.collectRefused, (message) => refusals.push(message));
      await waitFor(() => receveur.state.players?.get(receveur.sessionId) !== undefined);
      receveur.send(CREW_MESSAGES.takeSeat, { busId: driver.sessionId });
      const riders = () =>
        [...(receveur.state.passengers?.entries() ?? [])].filter(
          ([, p]) => p.busId === driver.sessionId,
        );
      // Place 0 is the first seat behind the driver, within reach of the receveur's start
      await waitFor(() => riders().some(([, p]) => p.place === 0) && riders().length >= 2);
      const [nearId] = riders().find(([, p]) => p.place === 0)!;
      const near = () => receveur.state.passengers!.get(nearId)!;
      expect(near().paid).toBe(false);

      // Not in first person: refused
      receveur.send(RECEVEUR_MESSAGES.view, { firstPerson: false });
      receveur.send(RECEVEUR_MESSAGES.collectFare, { passengerId: nearId });
      await waitFor(() => refusals.length === 1);
      expect(refusals[0]).toEqual({ passengerId: nearId, reason: 'notFirstPerson' });

      // In first person, within reach: collected (Passengers marks the rider paid)
      receveur.send(RECEVEUR_MESSAGES.view, { firstPerson: true });
      receveur.send(RECEVEUR_MESSAGES.collectFare, { passengerId: nearId });
      await waitFor(() => near().paid);
      receveur.send(RECEVEUR_MESSAGES.collectFare, { passengerId: nearId });
      await waitFor(() => refusals.length === 2);
      expect(refusals[1]).toEqual({ passengerId: nearId, reason: 'alreadyPaid' });

      // Walk to the back of the bus: the seat behind the driver is now out of reach
      for (const z of [-0.5, -1.2, -1.9, -2.6]) {
        await pause(350);
        receveur.send(RECEVEUR_MESSAGES.pose, { x: -0.62, z, yaw: 0, pitch: 0 });
      }
      const entry = () => receveur.state.receveurs!.get(driver.sessionId)!;
      await waitFor(() => entry().z < -2.5);
      // Places 1 to 4 are the front seats, all more than reach + slack from here
      const farRider = () => riders().find(([, p]) => !p.paid && p.place >= 1 && p.place <= 4);
      await waitFor(() => farRider() !== undefined);
      const [farId] = farRider()!;
      receveur.send(RECEVEUR_MESSAGES.collectFare, { passengerId: farId });
      await waitFor(() => refusals.length === 3);
      expect(refusals[2]).toEqual({ passengerId: farId, reason: 'outOfReach' });
      // Someone who doesn't ride this bus, and junk: refused or ignored, nobody paid
      receveur.send(RECEVEUR_MESSAGES.collectFare, { passengerId: 'nobody' });
      receveur.send(RECEVEUR_MESSAGES.collectFare, { passengerId: 42 });
      await waitFor(() => refusals.some((r) => (r as { reason: string }).reason === 'otherBus'));
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'steps a receveur out of the stopped bus at its door and back in, collecting only aboard',
    async () => {
      const join = await start();
      const driver = await join('Rabe');
      const receveur = await join('Koto', { role: 'receveur' });
      const refusals: unknown[] = [];
      receveur.onMessage(RECEVEUR_MESSAGES.doorRefused, (r) => refusals.push(r));
      const collectRefusals: unknown[] = [];
      receveur.onMessage(RECEVEUR_MESSAGES.collectRefused, (r) => collectRefusals.push(r));
      receveur.send(CREW_MESSAGES.takeSeat, { busId: driver.sessionId });
      const entry = () => driver.state.receveurs?.get(driver.sessionId);
      await waitFor(() => entry() !== undefined);

      // Only in first person
      receveur.send(RECEVEUR_MESSAGES.view, { firstPerson: false });
      receveur.send(RECEVEUR_MESSAGES.door, {});
      await waitFor(() => refusals.length === 1);
      expect(refusals[0]).toEqual({ reason: 'notFirstPerson' });

      // The start is next to the side door, and the bus (a dot at the origin) stands still:
      // out on the ground beside the door, facing out, in world coordinates
      receveur.send(RECEVEUR_MESSAGES.view, { firstPerson: true });
      receveur.send(RECEVEUR_MESSAGES.door, {});
      await waitFor(() => entry()!.outside);
      const [doorX, doorZ] = van.doors[0]!.position;
      expect([entry()!.x, entry()!.z]).toEqual([
        expect.closeTo(doorX - 0.6, 3),
        expect.closeTo(doorZ, 3),
      ]);
      expect(entry()!.yaw).toBeCloseTo(-Math.PI / 2, 3);

      // No collecting from outside; a pose still in the bus frame is dropped, one outside taken
      receveur.send(RECEVEUR_MESSAGES.collectFare, { passengerId: 'p1' });
      await waitFor(() => collectRefusals.length === 1);
      expect(collectRefusals[0]).toEqual({ passengerId: 'p1', reason: 'outside' });
      await pause(300);
      receveur.send(RECEVEUR_MESSAGES.pose, { x: -0.6, z: 0, yaw: 0, pitch: 0 });
      receveur.send(RECEVEUR_MESSAGES.pose, {
        outside: true,
        x: doorX - 0.9,
        z: doorZ,
        yaw: 1,
        pitch: 0,
      });
      await waitFor(() => Math.abs(entry()!.x - (doorX - 0.9)) < 1e-3);
      expect(entry()!.outside).toBe(true);

      // Back in through the door: on the floor, facing in
      receveur.send(RECEVEUR_MESSAGES.door, {});
      await waitFor(() => !entry()!.outside);
      expect(entry()!.x).toBeGreaterThanOrEqual(doorX - 1e-3);
      expect(entry()!.yaw).toBeCloseTo(Math.PI / 2, 3);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'puts a receveur left behind back aboard',
    async () => {
      // A leash shorter than where they land outside: left behind at once
      const join = await start({ door: { leashMeters: 0.3, leftBehindSeconds: 0.4 } });
      const driver = await join('Rabe');
      const receveur = await join('Koto', { role: 'receveur' });
      receveur.send(CREW_MESSAGES.takeSeat, { busId: driver.sessionId });
      const entry = () => driver.state.receveurs?.get(driver.sessionId);
      await waitFor(() => entry() !== undefined);
      receveur.send(RECEVEUR_MESSAGES.door, {});
      await waitFor(() => entry()!.outside);
      const outAt = Date.now();
      await waitFor(() => !entry()!.outside);
      expect(Date.now() - outAt).toBeGreaterThanOrEqual(300);
    },
    TEST_TIMEOUT_MS,
  );
});
