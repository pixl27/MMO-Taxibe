// Runs the real server (networking, crews, receveur) with SDK clients: a seated receveur appears
// in the bus at the interior's start, in first person; their pose is kept on the floor and to
// walking speed; only the bus's receveur moves it; leaving the seat removes them.
import { Client, type Room } from '@colyseus/sdk';
import {
  createLogger,
  CREW_MESSAGES,
  RECEVEUR_MESSAGES,
  WORLD_ROOM,
  type PlayerState,
  type ReceveurState,
  type VehicleInterior,
} from '@taxibe/shared';
import { loadConfig, loadModuleData } from '@taxibe/shared/node';
import { createConfigReader } from '@taxibe/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { startServer, type RunningServer } from '../core/index.ts';
import crewModule from '../crew/module.ts';
import { createNetworkingModule } from '../networking/index.ts';
import receveurModule from './module.ts';

const quietLogger = createLogger({ scope: 'test', level: 'error', sink: () => {} });
const TEST_TIMEOUT_MS = 15_000;

interface ReceveurRoomState {
  players?: Map<string, PlayerState>;
  receveurs?: Map<string, ReceveurState>;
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

async function start() {
  let port = 0;
  running = await startServer({
    modules: [
      createNetworkingModule({ port: 0, onListening: (p) => (port = p) }),
      crewModule,
      receveurModule,
    ],
    env: { LOG_LEVEL: 'error' },
    config: createConfigReader(await loadConfig()),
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
      const van = (await loadModuleData('vehicle-interiors')).get('van') as VehicleInterior;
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
});
