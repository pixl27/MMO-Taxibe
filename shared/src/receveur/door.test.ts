import { describe, expect, it } from 'vitest';
import type { VehicleInterior } from '../vehicles/index.ts';
import receveurJson from '../../config/client/receveur.json' with { type: 'json' };
import type { ReceveurConfig } from './config.schema.ts';
import {
  bodyToWorld,
  busYaw,
  doorDistanceOutside,
  doorRefusal,
  leftBehind,
  nearestDoor,
  stepInPlace,
  stepOutPlace,
  worldToBody,
  type BusPose,
} from './door.ts';

const door = (receveurJson as ReceveurConfig).door;
const interior = {
  walkable: [
    [
      [-0.5, -2],
      [0.5, -2],
      [0.5, 2],
      [-0.5, 2],
    ],
  ],
  // A side door on the right (-X) and a back door
  doors: [
    { id: 'side', position: [-0.55, 1], outward: [-1, 0] },
    { id: 'back', position: [0, -2.05], outward: [0, -1] },
  ],
} as unknown as VehicleInterior;
const parked: BusPose = { x: 10, z: 20, qx: 0, qy: 0, qz: 0, qw: 1, vx: 0, vz: 0 };
/** The same bus turned to face +X (a quarter turn left around the vertical). */
const facingX: BusPose = { ...parked, qy: Math.SQRT1_2, qw: Math.SQRT1_2 };

describe('stepping out of the bus and back in', () => {
  const ok = { firstPerson: true, outside: false, busSpeed: 0, doorDistance: 0.5 };

  it('steps out at a door of a stopped bus, in first person', () => {
    expect(doorRefusal(ok, door)).toBeUndefined();
    expect(doorRefusal({ ...ok, firstPerson: false }, door)).toBe('notFirstPerson');
    expect(doorRefusal({ ...ok, doorDistance: door.reachMeters + 0.1 }, door)).toBe('farFromDoor');
    expect(doorRefusal({ ...ok, busSpeed: 1 }, door)).toBe('busMoving');
  });

  it('steps back in while the bus starts moving (catching the door), not once it drives', () => {
    expect(doorRefusal({ ...ok, outside: true, busSpeed: 2 }, door)).toBeUndefined();
    expect(doorRefusal({ ...ok, outside: true, busSpeed: 4 }, door)).toBe('busMoving');
  });

  it('gives the server slack for lag, on distance and speed', () => {
    const late = { ...ok, busSpeed: 0.8, doorDistance: door.reachMeters + 0.2 };
    expect(doorRefusal(late, door)).toBeDefined();
    expect(doorRefusal(late, door, 0.4)).toBeUndefined();
  });

  it('turns floor plan points into the world and back', () => {
    expect(busYaw(facingX)).toBeCloseTo(Math.PI / 2);
    // Facing +X, the bus's forward (+Z) is world +X and its left (+X) is world -Z
    const [x, z] = bodyToWorld(facingX, 1, 2);
    expect([x, z]).toEqual([expect.closeTo(12), expect.closeTo(19)]);
    const [bx, bz] = worldToBody(facingX, x, z);
    expect([bx, bz]).toEqual([expect.closeTo(1), expect.closeTo(2)]);
  });

  it('finds the nearest door, and lands outside it facing out, or inside facing in', () => {
    expect(nearestDoor(interior, -0.3, 0.8)?.door.id).toBe('side');
    const out = stepOutPlace(parked, interior.doors[0]!, door);
    expect([out.x, out.z]).toEqual([expect.closeTo(10 - 0.55 - door.outsideMeters), 21]);
    expect(out.yaw).toBeCloseTo(-Math.PI / 2);
    expect(doorDistanceOutside(interior, parked, out.x, out.z)).toBeCloseTo(door.outsideMeters);
    const back = stepInPlace(interior, interior.doors[0]!);
    expect([back.x, back.z, back.yaw]).toEqual([-0.5, 1, expect.closeTo(Math.PI / 2)]);
  });

  it('counts a receveur as left behind while the bus drives or beyond the leash', () => {
    expect(leftBehind(0, 3, door)).toBe(false);
    expect(leftBehind(1, 3, door)).toBe(true);
    expect(leftBehind(0, door.leashMeters + 1, door)).toBe(true);
  });
});
