// Traffic offenses of one vehicle (M11, design notes 1.7), judged from how it moves: speeding,
// running a red light, not stopping at a stop sign, driving on the wrong side. Pure: the server
// runs it for every bus (rule 16), the client for its own when offline.
import type { TrafficConfig } from './config.schema.ts';
import { justTurnedRed, lightColor, type LightState } from './lights.ts';
import {
  placeOnStreets,
  signFor,
  stopLineDistance,
  type StreetPlace,
  type TrafficSigns,
} from './signs.ts';

export const OFFENSES = ['speeding', 'redLight', 'stopSign', 'wrongWay'] as const;
export type Offense = (typeof OFFENSES)[number];

export interface Motion {
  /** The vehicle's centre, in game meters. */
  readonly x: number;
  readonly z: number;
  /** Unit: m/s. */
  readonly vx: number;
  readonly vz: number;
}

export interface OffenseWatch {
  /** Call once per step with the vehicle's motion; returns the offenses just committed. */
  step(dtSeconds: number, motion: Motion, lights: LightState): Offense[];
}

const KMH_PER_MS = 3.6;

export function createOffenseWatch(signs: TrafficSigns, cfg: TrafficConfig): OffenseWatch {
  const o = cfg.offenses;
  const { xs, zs, width } = signs.streets;
  const lineAt = stopLineDistance(signs.streets, cfg);
  const inCity = ({ x, z }: Motion): boolean =>
    x >= xs[0]! - width / 2 &&
    x <= xs.at(-1)! + width / 2 &&
    z >= zs[0]! - width / 2 &&
    z <= zs.at(-1)! + width / 2;

  let last: Motion | undefined;
  /** Kept while standing still, when the velocity says nothing. */
  let direction: readonly [number, number] | undefined;
  let place: StreetPlace | undefined;
  let stopped = false;

  /** An offense that lasts: counts once it went on for `after`, then not again for a while. */
  const lasting = (after: number): ((dt: number, on: boolean) => boolean) => {
    let since = 0;
    let pause = 0;
    return (dt, on) => {
      pause -= dt;
      since = on ? since + dt : 0;
      if (since < after || pause > 0) return false;
      pause = o.repeatSeconds;
      return true;
    };
  };
  const speeding = lasting(o.speedingSeconds);
  const wrongWay = lasting(o.wrongWaySeconds);

  return {
    step(dt, motion, lights) {
      const { x, z, vx, vz } = motion;
      const kmh = Math.hypot(vx, vz) * KMH_PER_MS;
      if (last && Math.hypot(x - last.x, z - last.z) > o.teleportMeters) {
        place = undefined;
        direction = undefined;
      }
      last = motion;
      if (kmh > o.stoppedKmh) direction = [vx, vz];

      const before = place;
      place = direction && placeOnStreets(signs, x, z, direction[0], direction[1]);
      const sameWay =
        place !== undefined &&
        before?.junction === place.junction &&
        before.axis === place.axis &&
        before.heading === place.heading;
      if (!sameWay) stopped = false;

      const found: Offense[] = [];
      if (place) {
        const toLine = place.toCentre - lineAt;
        if (kmh <= o.stoppedKmh && toLine <= o.stopZone) stopped = true;
        if (sameWay && before!.toCentre > lineAt && toLine <= 0) {
          const sign = signFor(place.junction, place.axis);
          if (sign === 'stop' && !stopped) found.push('stopSign');
          if (
            sign === 'light' &&
            lightColor(place.junction, place.axis, lights.phase) === 'red' &&
            !justTurnedRed(lights, cfg.lights)
          ) {
            found.push('redLight');
          }
        }
      }
      if (speeding(dt, inCity(motion) && kmh > cfg.limitKmh + o.toleranceKmh)) {
        found.push('speeding');
      }
      const onWrongSide =
        place !== undefined &&
        place.toCentre > lineAt &&
        place.right < -o.wrongWayMargin &&
        kmh > o.wrongWayKmh;
      if (wrongWay(dt, onWrongSide)) found.push('wrongWay');
      return found;
    },
  };
}
