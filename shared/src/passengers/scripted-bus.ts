// A scripted bus for the sandbox and tests: drives a route at a steady speed, stops at every
// stop, and stops for people flagging it down and where a rider asked to get off, like a real
// driver would. Not used by the game.
import { pointAlong, type RoutePath } from './route-path.ts';
import type { PassengerSimulation, SimBus } from './simulation.ts';

export interface ScriptedBusOptions {
  readonly id: string;
  readonly route: RoutePath;
  readonly capacity: number;
  readonly speedMetersPerSecond: number;
  /** How long it waits at each stop or requested stop. */
  readonly stopSeconds: number;
  /** It stops when it gets this close to a requested destination or a waiting passenger. */
  readonly requestedStopMeters: number;
}

export interface ScriptedBus {
  /** Moves the bus one step; returns it as the simulation sees it. */
  step(dtSeconds: number, simulation: PassengerSimulation): SimBus;
  /** Distance driven so far (meters). */
  readonly distance: number;
}

export function createScriptedBus(options: ScriptedBusOptions): ScriptedBus {
  const { route } = options;
  let distance = 0;
  let waitLeft = 0;
  let nextStop = 0;
  /** Requests already stopped for ("on:id", "off:id"), so it doesn't stop twice for one. */
  const servedRequests = new Set<string>();

  function someoneNeedsAStop(x: number, z: number, simulation: PassengerSimulation): boolean {
    for (const p of simulation.passengers.values()) {
      const gettingOff = p.busId === options.id && p.stopRequested;
      const flaggingDown = p.phase === 'waiting' && p.variantId === route.variantId;
      if (!gettingOff && !flaggingDown) continue;
      const request = `${gettingOff ? 'off' : 'on'}:${p.id}`;
      if (servedRequests.has(request)) continue;
      const [tx, tz] = gettingOff ? [p.destinationX, p.destinationZ] : [p.x, p.z];
      if (Math.hypot(tx - x, tz - z) <= options.requestedStopMeters) {
        servedRequests.add(request);
        return true;
      }
    }
    return false;
  }

  return {
    get distance() {
      return distance;
    },
    step(dtSeconds, simulation) {
      let speed = 0;
      if (waitLeft > 0) {
        waitLeft -= dtSeconds;
      } else {
        speed = options.speedMetersPerSecond;
        distance += speed * dtSeconds;
        const stop = route.stops[nextStop % Math.max(1, route.stops.length)];
        const lapStart = Math.floor(nextStop / Math.max(1, route.stops.length)) * route.length;
        const here = pointAlong(route, distance);
        if (stop && distance >= lapStart + stop.at) {
          nextStop++;
          waitLeft = options.stopSeconds;
          speed = 0;
        } else if (someoneNeedsAStop(here.x, here.z, simulation)) {
          waitLeft = options.stopSeconds;
          speed = 0;
        }
      }
      const at = pointAlong(route, distance);
      return {
        id: options.id,
        variantId: route.variantId,
        x: at.x,
        z: at.z,
        speedMetersPerSecond: speed,
        capacity: options.capacity,
      };
    },
  };
}
