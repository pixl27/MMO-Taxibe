// Rules of a bus run (M7), pure and seeded so the server can run the same code later.
// The bus is free until the crew accepts the route at the terminus (stop 0). Then it is working:
// people wait at every stop, each with a stop further along the route where they get off. When
// the bus stands still at a stop, riders for that stop get off one by one, then the people
// waiting there get on while seats are left. Back at the terminus everyone gets off, the run
// ends and the bus is free again.
//
// Stops are visited in order. A visit is a stop in driving order: visits 0..n-1 are the stops,
// visit n is the terminus again at the end of the loop.
import { createRng } from '../core/random.ts';
import type { PassengersConfig } from './config.schema.ts';

type RunConfig = PassengersConfig['run'];

/** [x, z] on the ground. Unit: meters. */
export type RoutePoint = readonly [number, number];

export interface RunRoute {
  readonly id: string;
  /** In driving order, terminus first; the route loops back to it. */
  readonly stops: readonly { readonly id: string; readonly position: RoutePoint }[];
}

export interface Passenger {
  readonly id: string;
  /** Visit where they get on. */
  readonly from: number;
  /** Visit where they want to get off, always after `from`. */
  readonly to: number;
}

export type RunStatus = 'free' | 'working';

export interface RunState {
  status: RunStatus;
  /** Runs finished so far; picks the passengers of the next run. */
  runs: number;
  /** The visit the bus is heading to. */
  nextVisit: number;
  /** Visit the bus is standing at, if any. */
  dockedAt: number | null;
  /** True once the bus has left the terminus on this run, so it can end the loop there. */
  leftTerminus: boolean;
  /** Time banked for the passenger getting on or off. Unit: seconds. */
  timer: number;
  waiting: Passenger[];
  riders: Passenger[];
  delivered: number;
}

export interface BusSample {
  readonly position: RoutePoint;
  readonly speedKmh: number;
}

export type RunEvent =
  | { readonly type: 'started' }
  | { readonly type: 'boarded'; readonly passenger: Passenger }
  | { readonly type: 'alighted'; readonly passenger: Passenger; readonly visit: number }
  /** The bus passed their stop without stopping: they stay behind. */
  | { readonly type: 'missed'; readonly passenger: Passenger }
  | { readonly type: 'finished'; readonly delivered: number };

export function createRunState(): RunState {
  return {
    status: 'free',
    runs: 0,
    nextVisit: 0,
    dockedAt: null,
    leftTerminus: false,
    timer: 0,
    waiting: [],
    riders: [],
    delivered: 0,
  };
}

/** The stop index of a visit (the last visit is the terminus again). */
export const stopOfVisit = (route: RunRoute, visit: number): number => visit % route.stops.length;

const distance = (a: RoutePoint, b: RoutePoint): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

const stoppedNear = (route: RunRoute, bus: BusSample, visit: number, cfg: RunConfig): boolean =>
  Math.abs(bus.speedKmh) <= cfg.stopSpeedKmh &&
  distance(bus.position, route.stops[stopOfVisit(route, visit)]!.position) <= cfg.stopRadius;

/** The route can be accepted: the bus is free and stands at the terminus. */
export function canAccept(
  state: RunState,
  route: RunRoute,
  bus: BusSample,
  cfg: RunConfig,
): boolean {
  return state.status === 'free' && stoppedNear(route, bus, 0, cfg);
}

/** Starts a run: the bus is working and people wait at every stop. */
export function acceptRun(state: RunState, route: RunRoute, cfg: RunConfig): RunEvent[] {
  const n = route.stops.length;
  const rng = createRng(cfg.seed).fork(`${route.id}/run/${state.runs}`);
  const waiting: Passenger[] = [];
  for (let visit = 0; visit < n; visit++) {
    const count = rng.int(...cfg.waitingPerStop);
    for (let k = 0; k < count; k++) {
      waiting.push({ id: `${state.runs}/${visit}/${k}`, from: visit, to: rng.int(visit + 1, n) });
    }
  }
  Object.assign(state, {
    status: 'working',
    nextVisit: 0,
    dockedAt: null,
    leftTerminus: false,
    timer: 0,
    waiting,
    riders: [],
    delivered: 0,
  } satisfies Partial<RunState>);
  return [{ type: 'started' }];
}

/** One step of the run while the bus drives: docking at stops, people getting on and off. */
export function stepRun(
  state: RunState,
  route: RunRoute,
  bus: BusSample,
  dt: number,
  cfg: RunConfig,
): RunEvent[] {
  if (state.status !== 'working') return [];
  const n = route.stops.length;
  const events: RunEvent[] = [];
  if (distance(bus.position, route.stops[0]!.position) > cfg.stopRadius) state.leftTerminus = true;

  if (state.dockedAt === null || !stoppedNear(route, bus, state.dockedAt, cfg)) {
    state.dockedAt = null;
    state.timer = 0;
    let visit = state.nextVisit;
    const last = state.leftTerminus ? n : n - 1;
    while (visit <= last && !stoppedNear(route, bus, visit, cfg)) visit++;
    if (visit > last) return events;
    state.dockedAt = visit;
    state.nextVisit = visit;
    // Stops passed without stopping: their people stay behind
    for (const passenger of state.waiting.filter((p) => p.from < visit)) {
      events.push({ type: 'missed', passenger });
    }
    state.waiting = state.waiting.filter((p) => p.from >= visit);
  }

  const visit = state.dockedAt;
  state.timer += dt;
  for (;;) {
    // Riders for this stop (or a stop the bus skipped) get off first
    const off = state.riders.findIndex((p) => p.to <= visit);
    if (off >= 0) {
      if (state.timer < cfg.alightSeconds) break;
      state.timer -= cfg.alightSeconds;
      const [passenger] = state.riders.splice(off, 1);
      state.delivered++;
      events.push({ type: 'alighted', passenger: passenger!, visit });
      continue;
    }
    const on =
      state.riders.length < cfg.busCap ? state.waiting.findIndex((p) => p.from === visit) : -1;
    if (on >= 0) {
      if (state.timer < cfg.boardSeconds) break;
      state.timer -= cfg.boardSeconds;
      const [passenger] = state.waiting.splice(on, 1);
      state.riders.push(passenger!);
      events.push({ type: 'boarded', passenger: passenger! });
      continue;
    }
    // Nothing left to do here: no banked time, head for the next stop
    state.timer = 0;
    if (visit === n) {
      for (const passenger of state.waiting) events.push({ type: 'missed', passenger });
      events.push({ type: 'finished', delivered: state.delivered });
      Object.assign(state, { ...createRunState(), runs: state.runs + 1 });
    } else state.nextVisit = visit + 1;
    break;
  }
  return events;
}

/** What the crew sees: status, the next stop and who gets off there. */
export interface RunView {
  readonly status: RunStatus;
  readonly canAccept: boolean;
  readonly stops: number;
  /** Stop number of the next stop (0 = terminus); null while free. */
  readonly nextStop: number | null;
  /** Riders who get off at the next stop. */
  readonly gettingOff: number;
  /** People waiting at the next stop. */
  readonly waitingThere: number;
  readonly riders: number;
  readonly busCap: number;
  readonly delivered: number;
}

export function runView(state: RunState, route: RunRoute, bus: BusSample, cfg: RunConfig): RunView {
  const working = state.status === 'working';
  const visit = state.nextVisit;
  return {
    status: state.status,
    canAccept: canAccept(state, route, bus, cfg),
    stops: route.stops.length,
    nextStop: working ? stopOfVisit(route, visit) : null,
    gettingOff: working ? state.riders.filter((p) => p.to <= visit).length : 0,
    waitingThere: working ? state.waiting.filter((p) => p.from === visit).length : 0,
    riders: state.riders.length,
    busCap: cfg.busCap,
    delivered: state.delivered,
  };
}
