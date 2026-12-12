// The server's van movement alone: players spawn spread along the street, drive with their
// input, and keep their pedals when an input is late.
import {
  cityConfig,
  createConfigReader,
  createEventBus,
  createLogger,
  drivingConfig,
  generateGridCity,
  PlayerState,
  serverDrivingConfig,
  type MoveCommand,
  vehicleTuned,
  type VehicleSpec,
} from '@taxibe/shared';
import { loadConfig, loadModuleData } from '@taxibe/shared/node';
import { initPhysics } from '@taxibe/shared/physics';
import { beforeAll, describe, expect, it } from 'vitest';
import type { WorldMovement } from '../networking/index.ts';
import { slotOffset, vanMovement } from './van-movement.ts';

const STEP = 1 / 30;
let movement: WorldMovement;
let van: VehicleSpec;
const events = createEventBus();

beforeAll(async () => {
  await initPhysics();
  const config = createConfigReader(await loadConfig());
  const city = config.get(cityConfig).testCity;
  const specs = [...(await loadModuleData('vehicles')).values()] as VehicleSpec[];
  van = specs.find((s) => s.id === city.vehicleId)!;
  movement = vanMovement({
    drive: config.get(drivingConfig),
    server: config.get(serverDrivingConfig),
    spec: van,
    events,
    layout: generateGridCity(city),
    groundThickness: city.colliderThickness,
  }).create({
    roomId: 'test',
    logger: createLogger({ scope: 'test', level: 'error', sink: () => {} }),
  });
});

function drive(
  players: Map<string, PlayerState>,
  commands: Map<string, MoveCommand>,
  seconds: number,
): void {
  for (let t = 0; t < seconds; t += STEP) movement.step(STEP, players, commands);
}

describe('server van movement', () => {
  it('spreads spawn slots alternately ahead and behind', () => {
    expect([0, 1, 2, 3, 4].map((slot) => slotOffset(slot, 4, 8))).toEqual([0, 8, -8, 16, 0]);
  });

  it('drives a van forward with throttle and keeps the pedals when no input comes', () => {
    const player = new PlayerState();
    const players = new Map([['a', player]]);
    movement.join('a', player, 0);
    drive(players, new Map(), 1); // settle on the wheels
    const start = { x: player.x, z: player.z };
    drive(players, new Map([['a', { throttle: 1, steer: 0, handbrake: false, reset: false }]]), 2);
    drive(players, new Map(), 1); // late input: still on the gas
    expect(Math.hypot(player.x - start.x, player.z - start.z)).toBeGreaterThan(10);
    expect(Math.hypot(player.qx, player.qy, player.qz, player.qw)).toBeCloseTo(1);
    movement.leave('a');
  });

  it('drives a van as tuned, for its own room only', () => {
    const go = { throttle: 1, steer: 0, handbrake: false, reset: false };
    const distance = (roomId: string): number => {
      const player = new PlayerState();
      const players = new Map([['b', player]]);
      movement.join('b', player, 0);
      const spec = { ...van, performance: { ...van.performance, maxSpeedKmh: 20 } };
      events.emit(vehicleTuned, { roomId, sessionId: 'b', spec });
      drive(players, new Map(), 1);
      const start = { x: player.x, z: player.z };
      drive(players, new Map([['b', go]]), 4);
      movement.leave('b');
      return Math.hypot(player.x - start.x, player.z - start.z);
    };
    expect(distance('test')).toBeLessThan(distance('other') * 0.8);
  });
});
