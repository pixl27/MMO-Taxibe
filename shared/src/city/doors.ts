// Whether the bus is at a place's door: it enters by stopping within the door radius, and leaves
// by driving out of it (stopping is not needed to leave). Pure, one watcher per door.
import type { CityConfig } from './config.schema.ts';
import type { GroundPoint } from './route-loop.ts';

export type DoorChange = 'entered' | 'left' | null;

export interface DoorWatch {
  readonly inside: boolean;
  /** Bus position [x, y, z] and speed, once per frame; says when it entered or left. */
  update(position: readonly [number, number, number], speedKmh: number): DoorChange;
}

export function createDoorWatch(
  door: GroundPoint,
  cfg: CityConfig['testCity']['doors'],
): DoorWatch {
  let inside = false;
  return {
    get inside() {
      return inside;
    },
    update(position, speedKmh) {
      const distance = Math.hypot(position[0] - door[0], position[2] - door[1]);
      if (!inside && distance <= cfg.enterRadius && Math.abs(speedKmh) <= cfg.stopSpeedKmh) {
        inside = true;
        return 'entered';
      }
      if (inside && distance > cfg.enterRadius) {
        inside = false;
        return 'left';
      }
      return null;
    },
  };
}
