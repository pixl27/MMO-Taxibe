// Schema for vehicle interiors (M4, design notes 1.20). Files:
// shared/data/vehicle-interiors/<vehicle id>.json, one per vehicle type, made with the bus
// interior editor (M29). All positions are in the vehicle's body frame, like the vehicle data:
// meters, +Z forward, +X to the left, y up from the ground under the vehicle at rest.
import { z } from '../schema.ts';

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lowercase letters, digits and dashes');
const finite = z.number().finite();
/** A point on the floor plan: [x, z]. Unit: meters. */
const point2 = z.tuple([finite, finite]);
const point3 = z.tuple([finite, finite, finite]);
const yaw = finite.describe('Facing: 0 looks forward (+Z), π/2 looks left (+X). Unit: radians.');

export const interiorSchema = z.strictObject({
  /** Same as the file name, and the id of a vehicle in shared/data/vehicles/. */
  vehicleId: id,
  floorY: finite.describe('Height of the cabin floor. Unit: meters.'),
  walkable: z
    .array(z.array(point2).min(3))
    .min(1)
    .describe(
      'Walkable floor: polygons on the floor plan ([x, z] points, in order around the edge). The receveur walks inside their union.',
    ),
  doors: z
    .array(
      z.strictObject({
        id,
        position: point2.describe('Where the door meets the walkable floor. Unit: meters.'),
        outward: point2.describe('Direction out of the vehicle through this door (normalized).'),
      }),
    )
    .min(1),
  receveurStart: z
    .strictObject({ position: point2, yaw })
    .describe('Where a receveur starts when they join the bus (on the walkable floor).'),
  driverSeat: z
    .strictObject({ position: point3, yaw })
    .describe('Where the driver sits (for drawing the driver).'),
  spots: z
    .array(
      z.strictObject({
        kind: z.enum(['seat', 'stand']),
        position: point3.describe(
          'Where the passenger sits or stands (feet or seat). Unit: meters.',
        ),
        yaw,
      }),
    )
    .min(1)
    .describe(
      'Passenger places. Riders fill seats first, then standing places, each in this order. Their number is the capacity.',
    ),
});

export type VehicleInterior = z.infer<typeof interiorSchema>;
