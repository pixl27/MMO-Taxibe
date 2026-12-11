// Passenger simulation (M7): pure rules, no network and no Colyseus, so it runs the same on the
// server (authoritative), in the offline sandbox and in tests. Randomness only from the given
// seeded generator (rule 12).
//
// A passenger appears on a line variant (at a stop, or anywhere along the route to flag the bus
// down), waits, boards a bus of that variant that stops next to them with room, asks to get off
// near their destination, and gets off when the bus stops there. Fares: every passenger boards
// unpaid; collecting is Crews' job (M8), through markPaid().
import type { Rng } from '../core/random.ts';
import type { PassengerNpcConfig } from './config.schema.ts';
import { pointAlong, type RoutePath } from './route-path.ts';

export type PassengerPhase = 'waiting' | 'riding';

export interface SimPassenger {
  readonly id: string;
  readonly variantId: string;
  /** Where the passenger waits (game meters). */
  readonly x: number;
  readonly z: number;
  /** Where they want to get off. */
  readonly destinationX: number;
  readonly destinationZ: number;
  readonly phase: PassengerPhase;
  /** The bus they ride ('' while waiting). */
  readonly busId: string;
  /**
   * Their place in the bus: 0 for the first place in the interior's fill order (seats first,
   * then standing), the lowest free one when they board; -1 while waiting.
   */
  readonly place: number;
  readonly paid: boolean;
  /** True once they asked the bus to stop (near their destination). */
  readonly stopRequested: boolean;
  /** True once the bus passed their destination without stopping. */
  readonly missedStop: boolean;
}

/** What the simulation needs to know about a bus each step. */
export interface SimBus {
  readonly id: string;
  readonly variantId: string;
  readonly x: number;
  readonly z: number;
  readonly speedMetersPerSecond: number;
  readonly capacity: number;
  /** False: the bus takes no new riders (e.g. its driver dropped). Default true. */
  readonly boarding?: boolean;
}

/**
 * Why a rider got off: 'arrived' at their destination; 'missedStop': the bus passed their
 * destination without stopping, so they got off at the next stop it made; 'busGone': the bus
 * left the game with them on board; 'busEmptied': everyone was put off (the crew stayed offline,
 * design notes 1.6).
 */
export type AlightReason = 'arrived' | 'missedStop' | 'busGone' | 'busEmptied';

export type PassengerEvent =
  | { readonly type: 'spawned'; readonly passengerId: string; readonly variantId: string }
  | { readonly type: 'boarded'; readonly passengerId: string; readonly busId: string }
  | { readonly type: 'stopRequested'; readonly passengerId: string; readonly busId: string }
  | {
      readonly type: 'alighted';
      readonly passengerId: string;
      readonly busId: string;
      readonly paid: boolean;
      readonly reason: AlightReason;
    }
  | {
      readonly type: 'gaveUp';
      readonly passengerId: string;
      /** 'waitedTooLong', or 'serviceClosed': night started (design notes 1.5). */
      readonly reason: 'waitedTooLong' | 'serviceClosed';
    };

export interface PassengerSimulation {
  readonly passengers: ReadonlyMap<string, SimPassenger>;
  /** Advances by `dtSeconds` with the buses as they are now. Returns what happened. */
  step(dtSeconds: number, buses: readonly SimBus[]): PassengerEvent[];
  /** Marks a riding passenger's fare as collected. False if there is no such rider. */
  markPaid(passengerId: string): boolean;
  /** Riders of `busId` on board right now. */
  ridersOf(busId: string): number;
  /** Puts every rider of `busId` off now ('busEmptied'). Returns what happened. */
  emptyBus(busId: string): PassengerEvent[];
  /**
   * Night closes service (design notes 1.5): waiting passengers go home, nobody new appears or
   * boards, riders on board still get off at their destinations. Open by default.
   */
  setServiceOpen(open: boolean): void;
}

type MutablePassenger = { -readonly [K in keyof SimPassenger]: SimPassenger[K] };

interface Internal extends MutablePassenger {
  waitedSeconds: number;
  /** Seconds a bus has been stopped next to them (boarding) or at their destination. */
  dwellSeconds: number;
}

export interface PassengerSimulationOptions {
  readonly config: PassengerNpcConfig;
  /** Routes of the line variants passengers appear on, by variant id. */
  readonly routes: ReadonlyMap<string, RoutePath>;
  readonly rng: Rng;
}

const ID_PREFIX = 'p';

function distance(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

export function createPassengerSimulation(
  options: PassengerSimulationOptions,
): PassengerSimulation {
  const { config, routes, rng } = options;
  const passengers = new Map<string, Internal>();
  const spawnTimers = new Map<string, number>([...routes.keys()].map((id) => [id, 0]));
  let nextId = 0;
  let serviceOpen = true;

  function ridersOf(busId: string): number {
    let count = 0;
    for (const p of passengers.values()) if (p.phase === 'riding' && p.busId === busId) count++;
    return count;
  }

  function waitingOn(variantId: string): number {
    let count = 0;
    for (const p of passengers.values())
      if (p.phase === 'waiting' && p.variantId === variantId) count++;
    return count;
  }

  function spawn(route: RoutePath, events: PassengerEvent[]): void {
    const atStop = route.stops.length > 0 && rng.chance(config.atStopShare);
    const at = atStop ? rng.pick(route.stops).at : rng.float(0, route.length);
    const ride = rng.float(
      config.minRideMeters,
      Math.max(config.minRideMeters, config.maxRideMeters),
    );
    const start = pointAlong(route, at);
    const end = pointAlong(route, at + ride);
    const id = `${ID_PREFIX}${nextId++}`;
    passengers.set(id, {
      id,
      variantId: route.variantId,
      x: start.x,
      z: start.z,
      destinationX: end.x,
      destinationZ: end.z,
      phase: 'waiting',
      busId: '',
      place: -1,
      paid: false,
      stopRequested: false,
      missedStop: false,
      waitedSeconds: 0,
      dwellSeconds: 0,
    });
    events.push({ type: 'spawned', passengerId: id, variantId: route.variantId });
  }

  /** The lowest place number no rider of this bus holds. */
  function freePlace(busId: string): number {
    const taken = new Set<number>();
    for (const p of passengers.values()) {
      if (p.phase === 'riding' && p.busId === busId) taken.add(p.place);
    }
    let place = 0;
    while (taken.has(place)) place++;
    return place;
  }

  function isStopped(bus: SimBus): boolean {
    return bus.speedMetersPerSecond <= config.stoppedSpeedMetersPerSecond;
  }

  return {
    passengers,
    ridersOf,
    markPaid(passengerId) {
      const p = passengers.get(passengerId);
      if (!p || p.phase !== 'riding') return false;
      p.paid = true;
      return true;
    },
    setServiceOpen(open) {
      serviceOpen = open;
    },
    emptyBus(busId) {
      const events: PassengerEvent[] = [];
      for (const p of [...passengers.values()]) {
        if (p.phase !== 'riding' || p.busId !== busId) continue;
        passengers.delete(p.id);
        events.push({
          type: 'alighted',
          passengerId: p.id,
          busId,
          paid: p.paid,
          reason: 'busEmptied',
        });
      }
      return events;
    },
    step(dtSeconds, buses) {
      const events: PassengerEvent[] = [];
      if (!serviceOpen) {
        // Night: nobody waits or boards; riders still get off at their destinations
        for (const p of [...passengers.values()]) {
          if (p.phase !== 'waiting') continue;
          passengers.delete(p.id);
          events.push({ type: 'gaveUp', passengerId: p.id, reason: 'serviceClosed' });
        }
      }
      const busById = new Map(buses.map((b) => [b.id, b]));
      const riders = new Map(buses.map((b) => [b.id, ridersOf(b.id)]));

      for (const p of [...passengers.values()]) {
        if (p.phase === 'waiting') {
          p.waitedSeconds += dtSeconds;
          if (p.waitedSeconds >= config.maxWaitSeconds) {
            passengers.delete(p.id);
            events.push({ type: 'gaveUp', passengerId: p.id, reason: 'waitedTooLong' });
            continue;
          }
          const bus = buses.find(
            (b) =>
              b.variantId === p.variantId &&
              b.boarding !== false &&
              isStopped(b) &&
              (riders.get(b.id) ?? 0) < b.capacity &&
              distance(b.x, b.z, p.x, p.z) <= config.boardRadiusMeters,
          );
          p.dwellSeconds = bus ? p.dwellSeconds + dtSeconds : 0;
          if (bus && p.dwellSeconds >= config.boardSeconds) {
            p.phase = 'riding';
            p.busId = bus.id;
            p.place = freePlace(bus.id);
            p.dwellSeconds = 0;
            riders.set(bus.id, (riders.get(bus.id) ?? 0) + 1);
            events.push({ type: 'boarded', passengerId: p.id, busId: bus.id });
          }
          continue;
        }

        const bus = busById.get(p.busId);
        if (!bus) {
          passengers.delete(p.id);
          events.push({
            type: 'alighted',
            passengerId: p.id,
            busId: p.busId,
            paid: p.paid,
            reason: 'busGone',
          });
          continue;
        }
        const toDestination = distance(bus.x, bus.z, p.destinationX, p.destinationZ);
        if (!p.stopRequested && toDestination <= config.requestStopMeters) {
          p.stopRequested = true;
          events.push({ type: 'stopRequested', passengerId: p.id, busId: bus.id });
        }
        // Asked to stop, but the bus drove on past the destination
        if (p.stopRequested && !p.missedStop && toDestination > config.requestStopMeters) {
          p.missedStop = true;
        }
        const canGetOff =
          isStopped(bus) && (p.missedStop || toDestination <= config.alightRadiusMeters);
        p.dwellSeconds = canGetOff ? p.dwellSeconds + dtSeconds : 0;
        if (canGetOff && p.dwellSeconds >= config.alightSeconds) {
          passengers.delete(p.id);
          events.push({
            type: 'alighted',
            passengerId: p.id,
            busId: bus.id,
            paid: p.paid,
            reason: p.missedStop ? 'missedStop' : 'arrived',
          });
        }
      }

      for (const [variantId, route] of serviceOpen ? routes : []) {
        let timer = (spawnTimers.get(variantId) ?? 0) + dtSeconds;
        while (timer >= config.spawnEverySeconds) {
          timer -= config.spawnEverySeconds;
          if (waitingOn(variantId) < config.maxWaitingPerVariant) spawn(route, events);
        }
        spawnTimers.set(variantId, timer);
      }
      return events;
    },
  };
}
