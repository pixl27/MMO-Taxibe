// The trip to the speed road and back on the server: only from a circle, stopped, with a
// vehicle; two vans never arrive in each other; and the road is long enough for a tuned van.
import {
  cityConfig,
  createConfigReader,
  createEventBus,
  createLogger,
  createRng,
  drivingConfig,
  generateGridCity,
  KMH_PER_MPS,
  PlayerState,
  serverDrivingConfig,
  TRAVEL_MESSAGE,
  vehicleTuned,
  type CityConfig,
  type CityLayout,
  type MoveCommand,
  type VehicleSpec,
} from '@taxibe/shared';
import { loadConfig, loadModuleData } from '@taxibe/shared/node';
import { initPhysics } from '@taxibe/shared/physics';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { WorldFeatureInstance, WorldMovement } from '../networking/index.ts';
import { createTravelFeature } from './travel-feature.ts';
import { vanMovement } from './van-movement.ts';

const STEP = 1 / 30;
const logger = createLogger({ scope: 'test', level: 'error', sink: () => {} });
const events = createEventBus();
const IDLE: MoveCommand = { throttle: 0, steer: 0, handbrake: false, reset: false };

let city: CityConfig['testCity'];
let layout: CityLayout;
let van: VehicleSpec;
let movement: WorldMovement;
let travel: WorldFeatureInstance;
let players: Map<string, PlayerState>;
let create: () => WorldMovement;

beforeAll(async () => {
  await initPhysics();
  const config = createConfigReader(await loadConfig());
  city = config.get(cityConfig).testCity;
  layout = generateGridCity(city);
  van = (await loadModuleData('vehicles')).get(city.vehicleId) as VehicleSpec;
  create = () =>
    vanMovement({
      drive: config.get(drivingConfig),
      server: config.get(serverDrivingConfig),
      spec: van,
      events,
      layout,
      groundThickness: city.colliderThickness,
    }).create({ roomId: 'room', logger });
});

beforeEach(() => {
  movement?.dispose();
  movement = create();
  players = new Map();
  travel = createTravelFeature({ events, portals: layout.portals, doors: city.doors }).create({
    roomId: 'room',
    state: {},
    players,
    rng: createRng('test'),
    logger,
    send: () => {},
  });
});

function join(id: string): PlayerState {
  const player = new PlayerState();
  players.set(id, player);
  movement.join(id, player, players.size - 1);
  return player;
}
const run = (seconds: number, command: MoveCommand = IDLE): void => {
  const commands = new Map([...players.keys()].map((id) => [id, command]));
  for (let t = 0; t < seconds; t += STEP) movement.step(STEP, players, commands);
};
const ask = (id: string, payload: unknown): void => {
  travel.messages![TRAVEL_MESSAGE]!(id, payload);
  run(STEP);
};
const onRoad = (player: PlayerState): boolean => player.x > city.speedRoad.distance / 2;
/** The check reads the synced pose: say the player stands in the circle. */
const standIn = (player: PlayerState, portalId: string): void => {
  const { door } = layout.portals.find(({ id }) => id === portalId)!;
  Object.assign(player, { x: door[0], z: door[1], vx: 0, vz: 0 });
};

describe('trip to the speed road', () => {
  it('only goes from the circle, stopped, with a vehicle', () => {
    const player = join('a');
    ask('a', 'speed-road'); // at the spawn
    expect(onRoad(player)).toBe(false);
    standIn(player, 'speed-road');
    player.vx = 10;
    ask('a', 'speed-road');
    expect(onRoad(player)).toBe(false);
    for (const bad of [undefined, 3, 'moon', { id: 'speed-road' }]) {
      standIn(player, 'speed-road');
      ask('a', bad);
      expect(onRoad(player)).toBe(false);
    }
    standIn(player, 'speed-road');
    ask('a', 'speed-road');
    expect(onRoad(player)).toBe(true);
    run(2);
    expect(player.y).toBeGreaterThan(-1); // the road is solid
    standIn(player, 'city-from-end');
    ask('a', 'city-from-end');
    expect(onRoad(player)).toBe(false);
  });

  it('never puts two vans in the same spot', () => {
    const a = join('a');
    const b = join('b');
    for (const [id, player] of players) {
      standIn(player, 'speed-road');
      ask(id, 'speed-road');
    }
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(van.body.collisionSize[2]);
  });

  it('is long enough to reach 200 km/h and stop before the end', () => {
    const player = join('a');
    const performance = { ...van.performance, maxSpeedKmh: 200 };
    events.emit(vehicleTuned, { roomId: 'room', sessionId: 'a', spec: { ...van, performance } });
    standIn(player, 'speed-road');
    ask('a', 'speed-road');
    const brakeAt = layout.speedRoad.road.depth / 2 - city.speedRoad.brakeZone;
    let top = 0;
    while (player.z < brakeAt && top < 1000) {
      run(STEP, { ...IDLE, throttle: 1 });
      top = Math.max(top, Math.hypot(player.vx, player.vz) * KMH_PER_MPS);
      if (!onRoad(player) || player.vz < -1) throw new Error('left the road');
    }
    expect(top).toBeGreaterThan(190);
    while (player.vz > 1) run(STEP, { ...IDLE, throttle: -1 });
    expect(player.z).toBeLessThan(layout.speedRoad.road.depth / 2 - city.speedRoad.doorInset);
    expect(Math.abs(player.x - layout.portals[0]!.arrival.position[0])).toBeLessThan(2);
  });
});
