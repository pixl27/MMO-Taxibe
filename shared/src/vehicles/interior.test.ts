import { describe, expect, it } from 'vitest';
import { loadModuleData } from '../core/node/data-files.ts';
import { checkInteriorsData } from './data.schema.ts';
import {
  clampToFloor,
  distanceToFloor,
  groundInBody,
  insidePolygon,
  interiorCapacity,
  interiorProblems,
  onFloor,
  placeSpot,
  spotFillOrder,
} from './interior.ts';
import type { VehicleInterior } from './interior.schema.ts';

// An L-shaped floor: a 1 m × 4 m aisle plus a 1 m square door step on its right (-X)
const interior: VehicleInterior = {
  vehicleId: 'test',
  floorY: 0.5,
  walkable: [
    [
      [0, 0],
      [1, 0],
      [1, 4],
      [0, 4],
    ],
    [
      [-1, 1],
      [0, 1],
      [0, 2],
      [-1, 2],
    ],
  ],
  doors: [{ id: 'side', position: [-1, 1.5], outward: [-1, 0] }],
  receveurStart: { position: [0.5, 1], yaw: 0 },
  driverSeat: { position: [0.5, 1, 5], yaw: 0 },
  spots: [
    { kind: 'stand', position: [0.5, 0.5, 3], yaw: 0 },
    { kind: 'seat', position: [1.5, 1, 1], yaw: 0 },
    { kind: 'stand', position: [0.5, 0.5, 2], yaw: 0 },
    { kind: 'seat', position: [1.5, 1, 2], yaw: 0 },
  ],
};

describe('interior floor', () => {
  it('tells inside from outside a polygon', () => {
    const square = interior.walkable[0]!;
    expect(insidePolygon(square, 0.5, 2)).toBe(true);
    expect(insidePolygon(square, 1.5, 2)).toBe(false);
    expect(insidePolygon(square, 0.5, -0.1)).toBe(false);
  });

  it('walks on the union of the floor polygons', () => {
    expect(onFloor(interior, -0.5, 1.5)).toBe(true); // door step
    expect(onFloor(interior, -0.5, 3)).toBe(false); // beside the aisle, past the step
  });

  it('keeps a step that leaves the floor on its edge', () => {
    expect(clampToFloor(interior, 0.5, 2)).toEqual([0.5, 2]);
    const [x, z] = clampToFloor(interior, 1.4, 3);
    expect(x).toBeCloseTo(1);
    expect(z).toBeCloseTo(3);
    expect(distanceToFloor(interior, 1.5, 1)).toBeCloseTo(0.5);
    expect(distanceToFloor(interior, 0.2, 0.2)).toBe(0);
  });

  it('fills seats first, then standing places, each in file order', () => {
    expect(spotFillOrder(interior)).toEqual([1, 3, 0, 2]);
    expect(interiorCapacity(interior)).toBe(4);
  });

  it('reports a receveur start off the floor, bad door directions and repeated door ids', () => {
    expect(interiorProblems(interior)).toEqual([]);
    const broken: VehicleInterior = {
      ...interior,
      receveurStart: { position: [3, 3], yaw: 0 },
      doors: [
        { id: 'side', position: [-1, 1.5], outward: [-2, 0] },
        { id: 'side', position: [0, 4], outward: [0, 1] },
      ],
    };
    expect(interiorProblems(broken)).toEqual([
      'receveurStart is not on the walkable floor',
      'door "side": outward must be normalized',
      'door id "side" is used twice',
    ]);
    expect(checkInteriorsData(new Map([['other', interior]]))).toEqual([
      'other.json: vehicleId "test" must match the file name',
    ]);
  });
});

describe('interior data', () => {
  it('has an interior for every vehicle, and only for existing vehicles', async () => {
    const vehicles = await loadModuleData('vehicles');
    const interiors = await loadModuleData('vehicle-interiors');
    expect([...interiors.keys()].sort()).toEqual([...vehicles.keys()].sort());
    for (const value of interiors.values()) {
      const data = value as VehicleInterior;
      // Every spot's floor position is within a step of the walkable floor
      for (const spot of data.spots) {
        expect(distanceToFloor(data, spot.position[0], spot.position[2])).toBeLessThan(1.5);
      }
    }
  });
  it('puts the ground under the body at rest: wheel mount, sunk spring, wheel radius', () => {
    // Mount 0.5 up, spring 0.4 long sunk to 0.3 (half its 0.2 travel), wheel radius 0.3
    expect(
      groundInBody({ mountY: 0.5, suspensionRest: 0.4, suspensionTravel: 0.2, radius: 0.3 }),
    ).toBeCloseTo(-0.1);
  });
  it('finds the spot of a rider place: seats first, nothing past the capacity', () => {
    const order = spotFillOrder(interior);
    expect(placeSpot(interior, 0)).toBe(interior.spots[order[0]!]);
    expect(placeSpot(interior, order.length - 1)).toBe(interior.spots[order.at(-1)!]);
    expect(placeSpot(interior, order.length)).toBeUndefined();
    expect(placeSpot(interior, -1)).toBeUndefined();
  });
});
