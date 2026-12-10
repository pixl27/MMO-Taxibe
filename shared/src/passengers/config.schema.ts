// Config schema for Passengers (M7). Values: shared/config/client/passengers.json (client side:
// nothing here is secret, and the offline sandbox runs the same simulation in the browser).
import { defineConfigSchema, z } from '../schema.ts';

const seconds = (what: string, max: number) =>
  z.number().min(0).max(max).describe(`${what} Unit: seconds.`);
const meters = (what: string, max: number) =>
  z.number().min(0).max(max).describe(`${what} Unit: meters.`);

export const passengersConfigSchema = z.strictObject({
  spawnEverySeconds: z
    .number()
    .positive()
    .max(600)
    .describe('A new passenger appears on each line variant this often. Unit: seconds.'),
  maxWaitingPerVariant: z
    .number()
    .int()
    .min(0)
    .max(200)
    .describe('No new passengers on a variant while this many are already waiting.'),
  atStopShare: z
    .number()
    .min(0)
    .max(1)
    .describe(
      'Share of passengers who wait at a stop; the others flag the bus down anywhere along the route. 0 to 1.',
    ),
  minRideMeters: meters(
    'Shortest ride: the destination is at least this far along the route.',
    50_000,
  ),
  maxRideMeters: meters('Longest ride along the route.', 50_000),
  maxWaitSeconds: seconds('A waiting passenger gives up and leaves after this long.', 3600),
  boardRadiusMeters: meters(
    'A bus must stop this close to a waiting passenger to pick them up.',
    100,
  ),
  stoppedSpeedMetersPerSecond: z
    .number()
    .min(0)
    .max(10)
    .describe('A bus at or below this speed counts as stopped. Unit: meters per second.'),
  boardSeconds: seconds('Time a bus must stay stopped next to a passenger for them to get in.', 60),
  alightRadiusMeters: meters(
    "A bus must stop this close to a passenger's destination to drop them.",
    200,
  ),
  alightSeconds: seconds(
    'Time a bus must stay stopped at the destination for the passenger to get out.',
    60,
  ),
  requestStopMeters: meters(
    'A riding passenger asks to get off when the bus comes this close to their destination.',
    1000,
  ),
  standInBus: z
    .strictObject({
      variantId: z
        .string()
        .min(1)
        .describe('Line variant every stand-in bus serves (a variant id from shared/data/lines/).'),
      capacity: z.number().int().min(1).max(100).describe('Passengers a stand-in bus can carry.'),
    })
    .describe(
      'Until driving and crews put real buses on the server, every player in the room counts as a bus with these values.',
    ),
});

export type PassengersConfig = z.infer<typeof passengersConfigSchema>;

export const configSchemas = [defineConfigSchema('client', 'passengers', passengersConfigSchema)];
