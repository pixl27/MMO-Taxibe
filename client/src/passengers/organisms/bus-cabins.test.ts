import { describe, expect, it } from 'vitest';
import { InstancedMesh, Matrix4, Scene, Vector3 } from 'three';
import passengersJson from '../../../../shared/config/client/passengers.json' with { type: 'json' };
import type { PassengersConfig, VehicleInterior } from '@taxibe/shared';
import { createBusCabins } from './bus-cabins.ts';

const cfg = (passengersJson as PassengersConfig).cabin;
const square: [number, number][] = [
  [-0.3, -1],
  [0.3, -1],
  [0.3, 1],
  [-0.3, 1],
];
const interior = (seats: number) =>
  ({
    floorY: 0.6,
    walkable: [square],
    spots: Array.from({ length: seats }, (_, i) => ({
      kind: 'seat',
      position: [0.6, 0.95, i],
      yaw: 0,
    })),
  }) as unknown as VehicleInterior;
const interiors: Record<string, VehicleInterior> = { van: interior(3), bus: interior(40) };
const pose = (x: number) => ({ x, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 });
const named = (scene: Scene, name: string) => scene.getObjectByName(name) as InstancedMesh;

describe('bus cabins', () => {
  it('draws the seats and floor of every bus, one mesh for all seats', () => {
    const scene = new Scene();
    const cabins = createBusCabins(
      scene,
      cfg,
      (id) => interiors[id],
      () => -0.1,
    );
    cabins.update([
      { vehicleId: 'van', pose: pose(0) },
      { vehicleId: 'van', pose: pose(10) },
      { vehicleId: 'bus', pose: pose(20) },
      { vehicleId: 'no-interior', pose: pose(30) },
    ]);
    // 3 + 3 + 40 seats: past the first size, so the mesh grew
    expect(named(scene, 'CabinSeats').count).toBe(46);
    expect(named(scene, 'CabinSeatBases').count).toBe(46);
    expect(named(scene, 'CabinFloor:van').count).toBe(2);
    expect(named(scene, 'CabinFloor:bus').count).toBe(1);
  });

  it('places a seat in its bus, and hides cabins of buses no longer drawn', () => {
    const scene = new Scene();
    const cabins = createBusCabins(
      scene,
      cfg,
      (id) => interiors[id],
      () => -0.1,
    );
    cabins.update([{ vehicleId: 'van', pose: pose(10) }]);
    const seat = new Matrix4();
    named(scene, 'CabinSeats').getMatrixAt(2, seat);
    const at = new Vector3().setFromMatrixPosition(seat);
    expect([at.x, at.y, at.z]).toEqual([
      expect.closeTo(10.6),
      expect.closeTo(0.85),
      expect.closeTo(2),
    ]);
    cabins.update([]);
    expect(named(scene, 'CabinSeats').count).toBe(0);
    expect(named(scene, 'CabinFloor:van').count).toBe(0);
  });
});
