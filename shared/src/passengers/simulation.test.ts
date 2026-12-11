import { describe, expect, it } from 'vitest';
import { createRng } from '../core/random.ts';
import { toLocalMeters } from '../lines/local-meters.ts';
import type { LineVariant } from '../lines/data.schema.ts';
import type { PassengerNpcConfig } from './config.schema.ts';
import { createScriptedBus } from './scripted-bus.ts';
import { pointAlong, routePath, routePathFromLoop, type RoutePath } from './route-path.ts';
import { createPassengerSimulation, type PassengerEvent, type SimBus } from './simulation.ts';

const DT = 1 / 30;
const ORIGIN: [number, number] = [47.5, -18.9];

// A 1 km straight route east of the origin and back, with stops at both ends.
const EAST_KM = 0.009_5; // ≈ 1 km of longitude at this latitude
const variant = {
  id: 'test',
  route: { kind: 'outAndBack', outbound: [ORIGIN, [ORIGIN[0] + EAST_KM, ORIGIN[1]]] },
  stops: [
    { id: 'a', name: 'A', position: ORIGIN },
    { id: 'b', name: 'B', position: [ORIGIN[0] + EAST_KM, ORIGIN[1]] },
  ],
} as unknown as LineVariant;

const config: PassengerNpcConfig = {
  spawnEverySeconds: 1,
  maxWaitingPerVariant: 5,
  atStopShare: 1,
  minRideMeters: 300,
  maxRideMeters: 300,
  maxWaitSeconds: 60,
  boardRadiusMeters: 8,
  stoppedSpeedMetersPerSecond: 0.5,
  boardSeconds: 1,
  alightRadiusMeters: 20,
  alightSeconds: 1,
  requestStopMeters: 100,
  standInBus: { variantId: 'test', capacity: 2, testCityRoute: false },
};

function setup(overrides: Partial<PassengerNpcConfig> = {}, seed = 'seed') {
  const route = routePath(variant, ORIGIN);
  const simulation = createPassengerSimulation({
    config: { ...config, ...overrides },
    routes: new Map([[route.variantId, route]]),
    rng: createRng(seed),
  });
  return { route, simulation };
}

function bus(route: RoutePath, at: number, speed = 0, capacity = 2): SimBus {
  const p = pointAlong(route, at);
  return {
    id: 'bus',
    variantId: route.variantId,
    x: p.x,
    z: p.z,
    speedMetersPerSecond: speed,
    capacity,
  };
}

function run(seconds: number, step: () => PassengerEvent[]): PassengerEvent[] {
  const events: PassengerEvent[] = [];
  for (let t = 0; t < seconds; t += DT) events.push(...step());
  return events;
}

describe('local meters', () => {
  it('puts the origin at 0, east at +x and north at +z', () => {
    expect(toLocalMeters(ORIGIN, ORIGIN)).toEqual({ x: 0, z: 0 });
    const east = toLocalMeters([ORIGIN[0] + EAST_KM, ORIGIN[1]], ORIGIN);
    expect(east.x).toBeGreaterThan(990);
    expect(east.x).toBeLessThan(1010);
    expect(toLocalMeters([ORIGIN[0], ORIGIN[1] + 0.001], ORIGIN).z).toBeCloseTo(111.2, 0);
  });
});

describe('route path', () => {
  it('measures the driven loop and places stops along it', () => {
    const route = routePath(variant, ORIGIN);
    expect(route.length).toBeCloseTo(2 * route.cumulative[1]!, 6);
    expect(route.stops.map((s) => Math.round(s.at))).toEqual([0, Math.round(route.cumulative[1]!)]);
  });

  it('wraps distances around the loop', () => {
    const route = routePath(variant, ORIGIN);
    expect(pointAlong(route, route.length + 10)).toEqual(pointAlong(route, 10));
    expect(pointAlong(route, -10)).toEqual(pointAlong(route, route.length - 10));
  });
});

describe('passenger simulation', () => {
  it('spawns passengers at the configured rate, up to the waiting limit', () => {
    const { simulation } = setup();
    run(3.01, () => simulation.step(DT, []));
    expect(simulation.passengers.size).toBe(3);
    run(20, () => simulation.step(DT, []));
    expect(simulation.passengers.size).toBe(config.maxWaitingPerVariant);
  });

  it('is reproducible from the seed (rule 12)', () => {
    const positions = (seed: string) => {
      const { simulation } = setup({ atStopShare: 0 }, seed);
      run(5.01, () => simulation.step(DT, []));
      return [...simulation.passengers.values()].map((p) => [p.x, p.z, p.destinationX]);
    };
    expect(positions('one')).toEqual(positions('one'));
    expect(positions('one')).not.toEqual(positions('two'));
  });

  it('boards only a stopped bus of the right line, close enough, after the boarding time', () => {
    const { route, simulation } = setup({ maxWaitingPerVariant: 1, atStopShare: 1 });
    run(1.01, () => simulation.step(DT, []));
    const [waiting] = [...simulation.passengers.values()];
    const stopAt = route.stops.find((s) => {
      const p = pointAlong(route, s.at);
      return Math.hypot(p.x - waiting!.x, p.z - waiting!.z) < 1;
    })!.at;

    // Moving past: no boarding
    expect(run(2, () => simulation.step(DT, [bus(route, stopAt, 5)]))).toEqual([]);
    // Wrong line: no boarding
    const other = { ...bus(route, stopAt), variantId: 'other' };
    expect(run(2, () => simulation.step(DT, [other]))).toEqual([]);
    // Too far: no boarding
    expect(run(2, () => simulation.step(DT, [bus(route, stopAt + 50)]))).toEqual([]);
    // Stopped next to them: boards after boardSeconds
    const events = run(1.1, () => simulation.step(DT, [bus(route, stopAt)]));
    expect(events).toContainEqual({ type: 'boarded', passengerId: waiting!.id, busId: 'bus' });
    expect(simulation.passengers.get(waiting!.id)).toMatchObject({
      phase: 'riding',
      busId: 'bus',
      paid: false,
    });
  });

  it('never boards more riders than the bus holds', () => {
    const { route, simulation } = setup({ maxWaitingPerVariant: 5, atStopShare: 1 });
    run(5.01, () => simulation.step(DT, []));
    // Stop at both stops long enough for everyone there
    for (const stop of route.stops) run(2, () => simulation.step(DT, [bus(route, stop.at, 0, 2)]));
    expect(simulation.ridersOf('bus')).toBe(2);
  });

  it('gives each rider the lowest free place in the bus', () => {
    const { route, simulation } = setup({ maxWaitingPerVariant: 5, atStopShare: 1 });
    run(5.01, () => simulation.step(DT, []));
    for (const stop of route.stops) run(2, () => simulation.step(DT, [bus(route, stop.at, 0, 3)]));
    const places = () =>
      [...simulation.passengers.values()]
        .filter((p) => p.phase === 'riding')
        .map((p) => p.place)
        .sort();
    expect(places()).toEqual([0, 1, 2]);
    const waiting = [...simulation.passengers.values()].filter((p) => p.phase === 'waiting');
    expect(waiting.every((p) => p.place === -1)).toBe(true);
  });

  it('asks to stop near the destination, then gets off when the bus stops there', () => {
    const { route, simulation } = setup({ maxWaitingPerVariant: 1, atStopShare: 1 });
    run(1.01, () => simulation.step(DT, []));
    const passenger = [...simulation.passengers.values()][0]!;
    const start = route.stops.find(
      (s) =>
        Math.hypot(
          pointAlong(route, s.at).x - passenger.x,
          pointAlong(route, s.at).z - passenger.z,
        ) < 1,
    )!.at;
    run(1.1, () => simulation.step(DT, [bus(route, start)]));

    const events: PassengerEvent[] = [];
    let at = start;
    // Drive at 10 m/s until the destination (300 m on), then stop there
    while (at < start + config.minRideMeters) {
      at += 10 * DT;
      events.push(...simulation.step(DT, [bus(route, at, 10)]));
    }
    expect(events.map((e) => e.type)).toContain('stopRequested');
    expect(simulation.passengers.has(passenger.id)).toBe(true);
    events.push(...run(1.1, () => simulation.step(DT, [bus(route, at)])));
    expect(events).toContainEqual({
      type: 'alighted',
      passengerId: passenger.id,
      busId: 'bus',
      paid: false,
      reason: 'arrived',
    });
  });

  it('gets off at the next stop when the bus drives past the destination', () => {
    const { route, simulation } = setup({ maxWaitingPerVariant: 1, atStopShare: 1 });
    run(1.01, () => simulation.step(DT, []));
    const passenger = [...simulation.passengers.values()][0]!;
    const start = route.stops.find(
      (s) =>
        Math.hypot(
          pointAlong(route, s.at).x - passenger.x,
          pointAlong(route, s.at).z - passenger.z,
        ) < 1,
    )!.at;
    run(1.1, () => simulation.step(DT, [bus(route, start)]));
    let at = start;
    while (at < start + config.minRideMeters + 2 * config.requestStopMeters) {
      at += 10 * DT;
      simulation.step(DT, [bus(route, at, 10)]);
    }
    const events = run(1.1, () => simulation.step(DT, [bus(route, at)]));
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'alighted', reason: 'missedStop' }),
    );
  });

  it('tracks paid and unpaid riders separately (for Crews, M8)', () => {
    const { route, simulation } = setup({ maxWaitingPerVariant: 1, atStopShare: 1 });
    run(1.01, () => simulation.step(DT, []));
    const passenger = [...simulation.passengers.values()][0]!;
    expect(simulation.markPaid(passenger.id)).toBe(false); // not on board yet
    for (const stop of route.stops) run(1.1, () => simulation.step(DT, [bus(route, stop.at)]));
    expect(simulation.markPaid(passenger.id)).toBe(true);
    expect(simulation.passengers.get(passenger.id)?.paid).toBe(true);
    expect(simulation.markPaid('nobody')).toBe(false);
  });

  it('drops riders when their bus leaves the game, and waiting passengers give up', () => {
    const { route, simulation } = setup({
      maxWaitingPerVariant: 1,
      atStopShare: 1,
      maxWaitSeconds: 5,
    });
    run(1.01, () => simulation.step(DT, []));
    for (const stop of route.stops) run(1.1, () => simulation.step(DT, [bus(route, stop.at)]));
    const rider = [...simulation.passengers.values()].find((p) => p.phase === 'riding')!;
    const gone = simulation.step(DT, []);
    expect(gone).toContainEqual(
      expect.objectContaining({ passengerId: rider.id, reason: 'busGone' }),
    );

    const events = run(6, () => simulation.step(DT, []));
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'gaveUp', reason: 'waitedTooLong' }),
    );
  });

  it('empties a bus: every rider gets off at once, paid or not', () => {
    const { route, simulation } = setup({ maxWaitingPerVariant: 2, atStopShare: 1 });
    run(2.01, () => simulation.step(DT, []));
    for (const stop of route.stops) run(1.1, () => simulation.step(DT, [bus(route, stop.at)]));
    const riders = [...simulation.passengers.values()].filter((p) => p.phase === 'riding');
    expect(riders.length).toBeGreaterThan(0);
    simulation.markPaid(riders[0]!.id);
    const events = simulation.emptyBus('bus');
    expect(events).toHaveLength(riders.length);
    expect(events).toContainEqual(
      expect.objectContaining({ passengerId: riders[0]!.id, paid: true, reason: 'busEmptied' }),
    );
    expect(simulation.ridersOf('bus')).toBe(0);
    expect(simulation.emptyBus('bus')).toEqual([]);
  });

  it('boards nobody on a bus that is not boarding (its driver dropped)', () => {
    const { route, simulation } = setup({ maxWaitingPerVariant: 2, atStopShare: 1 });
    run(2.01, () => simulation.step(DT, []));
    const closed = (at: number): SimBus => ({ ...bus(route, at), boarding: false });
    for (const stop of route.stops) run(1.1, () => simulation.step(DT, [closed(stop.at)]));
    expect(simulation.ridersOf('bus')).toBe(0);
  });

  it('closes at night: waiting passengers go home, nobody boards, riders still get off', () => {
    const { route, simulation } = setup({ maxWaitingPerVariant: 2, atStopShare: 1 });
    run(2.01, () => simulation.step(DT, []));
    // One rider on board, then night
    const first = [...simulation.passengers.values()][0]!;
    const start = route.stops.find(
      (s) =>
        Math.hypot(pointAlong(route, s.at).x - first.x, pointAlong(route, s.at).z - first.z) < 1,
    )!.at;
    run(1.1, () => simulation.step(DT, [bus(route, start, 0, 1)]));
    expect(simulation.passengers.get(first.id)?.phase).toBe('riding');

    simulation.setServiceOpen(false);
    const night = simulation.step(DT, [bus(route, start, 0, 1)]);
    const waiting = [...simulation.passengers.values()].filter((p) => p.phase === 'waiting');
    expect(waiting).toEqual([]);
    expect(night).toContainEqual(
      expect.objectContaining({ type: 'gaveUp', reason: 'serviceClosed' }),
    );
    // Nobody new appears, even with time and an empty stopped bus
    const later = run(5, () => simulation.step(DT, [bus(route, start, 0, 2)]));
    expect(later.filter((e) => e.type === 'spawned' || e.type === 'boarded')).toEqual([]);
    // The rider still gets off at their destination
    let at = start;
    const rides: PassengerEvent[] = [];
    while (at < start + config.minRideMeters) {
      at += 10 * DT;
      rides.push(...simulation.step(DT, [bus(route, at, 10)]));
    }
    rides.push(...run(1.1, () => simulation.step(DT, [bus(route, at)])));
    expect(rides).toContainEqual(
      expect.objectContaining({ type: 'alighted', passengerId: first.id }),
    );

    simulation.setServiceOpen(true);
    const morning = run(1.1, () => simulation.step(DT, []));
    expect(morning.map((e) => e.type)).toContain('spawned');
  });
});

describe('scripted bus', () => {
  it('drives the route and carries passengers from stop to destination', () => {
    const { route, simulation } = setup({ maxWaitingPerVariant: 3, atStopShare: 0.5 });
    const scripted = createScriptedBus({
      id: 'bus',
      route,
      capacity: 10,
      speedMetersPerSecond: 10,
      stopSeconds: 2,
      requestedStopMeters: 5,
    });
    const events = run(600, () => simulation.step(DT, [scripted.step(DT, simulation)]));
    const types = events.map((e) => e.type);
    expect(types.filter((t) => t === 'boarded').length).toBeGreaterThan(10);
    expect(
      events.filter((e) => e.type === 'alighted' && e.reason === 'arrived').length,
    ).toBeGreaterThan(10);
  });
});

describe('route path from the city loop', () => {
  it('closes the loop and places stops by distance along it', () => {
    const square = routePathFromLoop({
      id: 'city/loop',
      path: [
        [0, 0],
        [0, 100],
        [100, 100],
        [100, 0],
      ],
      stops: [
        { id: 'stop-0', number: 0, position: [0, 50], sign: [-3, 50], yaw: 0 },
        { id: 'stop-1', number: 1, position: [50, 100], sign: [50, 103], yaw: Math.PI / 2 },
      ],
    });
    expect(square.variantId).toBe('city/loop');
    expect(square.length).toBeCloseTo(400);
    expect(square.stops.map((s) => s.at)).toEqual([50, 150]);
  });
});
