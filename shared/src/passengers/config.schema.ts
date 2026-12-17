// Config schema for passengers and bus runs (M7): shared/config/client/passengers.json.
// `run`, `visuals`, `guide`: the bus run in the test city, run by the client for now (run.ts).
// `riders`, `cabin`: how riders and the cabin (seats, floor) are drawn inside buses (client).
// `npcs`: the passenger simulation the server runs in the world room (simulation.ts); client
// side too, since the offline sandbox runs the same rules and nothing in it is secret.
import { defineConfigSchema, z } from '../schema.ts';

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'color like "#bfd1e6"');
const positive = z.number().positive();
const meters = (text: string) => positive.describe(`${text} Unit: meters.`);
const seconds = (text: string) => positive.describe(`${text} Unit: seconds.`);
const npcSeconds = (what: string, max: number) =>
  z.number().min(0).max(max).describe(`${what} Unit: seconds.`);
const npcMeters = (what: string, max: number) =>
  z.number().min(0).max(max).describe(`${what} Unit: meters.`);

export const passengersConfigSchema = z.strictObject({
  run: z.strictObject({
    seed: z.string().min(1).describe('Same seed, same passengers on every run number (rule 12).'),
    busCap: z.number().int().min(1).describe('Most passengers on board at once.'),
    stopRadius: meters('The bus counts as at a stop within this distance of it.'),
    stopSpeedKmh: z
      .number()
      .min(0)
      .describe('The bus counts as stopped at or below this speed. Unit: km/h.'),
    boardSeconds: seconds('Time for one passenger to get on.'),
    alightSeconds: seconds('Time for one passenger to get off.'),
    waitingPerStop: z
      .tuple([z.number().int().min(0), z.number().int().min(0)])
      .refine(([min, max]) => min <= max, 'min must not exceed max')
      .describe('People waiting at each stop when a run starts: [min, max], both included.'),
  }),
  visuals: z.strictObject({
    personSpacing: meters('Gap between two people in the queue at a stop.'),
    lingerSeconds: seconds('How long people who got off stay visible at the stop.'),
    signHeight: meters('Height of the stop sign post.'),
    postWidth: meters('Width of the stop sign post.'),
    plateWidth: meters('Width of the sign plate.'),
    plateHeight: meters('Height of the sign plate.'),
    postColor: color,
    stopColor: color.describe('Plate color of an ordinary stop.'),
    terminusColor: color.describe('Plate color of the terminus, where runs start.'),
  }),
  guide: z.strictObject({
    lookahead: meters('On the route, the arrow points this far ahead along it.'),
    onRouteDistance: meters('The bus counts as on the route within this distance of its lane.'),
    arrowHeight: meters('Height of the arrow above the bus position.'),
    arrowLength: meters('Length of the arrow.'),
    arrowWidth: meters('Width of the arrow at its base.'),
    ringRadius: meters('Outer radius of the circle on the road where the bus should stop.'),
    ringWidth: meters('Width of that circle line.'),
    ringLift: meters('Height of the circle above the road (no flicker with the asphalt).'),
    ringSegments: z.number().int().min(8).describe('Smoothness of the circle.'),
  }),
  people: z
    .strictObject({
      body: z
        .strictObject({
          hipHeight: positive.max(1.5).describe('From the ground to the hips. Unit: meters.'),
          shoulderHeight: positive
            .max(2)
            .describe('From the ground to the shoulders. Unit: meters.'),
          neckMeters: positive.max(0.3),
          headMeters: positive.max(0.5).describe('Size of the head (a cube). Unit: meters.'),
          shoulderWidth: positive.max(1),
          waistWidth: positive.max(1),
          torsoDepth: positive.max(0.6),
          legWidth: positive.max(0.4),
          armWidth: positive.max(0.3),
          armLength: positive
            .max(1.2)
            .describe('From the shoulder to the fingertips. Unit: meters.'),
          handMeters: positive.max(0.3),
          shoeHeight: positive.max(0.2),
          footLength: positive.max(0.5),
          hairMeters: positive
            .max(0.1)
            .describe('Thickness of the hair on the head. Unit: meters.'),
          thighLength: positive
            .max(0.8)
            .describe('Seated: from the seat back edge to the knee. Unit: meters.'),
          seatToFloor: positive
            .max(0.8)
            .describe('Seated: from the seat surface down to the soles. Unit: meters.'),
        })
        .describe('Sizes of a passenger, standing on the ground (seated uses the same parts).'),
      heightVariation: z
        .tuple([positive.max(1.5), positive.max(1.5)])
        .refine(([min, max]) => min <= max, 'min must not exceed max')
        .describe('Each person is scaled by a factor in [min, max], picked from their id.'),
      skinColors: z.array(color).min(1),
      shirtColors: z.array(color).min(1).describe('Shirt colors, picked per passenger.'),
      pantsColors: z
        .array(color)
        .min(1)
        .describe('Trousers and skirt colors, picked per passenger.'),
      hairColor: color,
      shoesColor: color,
      shading: z
        .number()
        .min(0)
        .max(1)
        .describe(
          'How dark the side away from the light gets (0: flat colors). People are unlit (cheap, readable in a dark bus) with this fixed shading.',
        ),
      swayMeters: z
        .number()
        .min(0)
        .max(0.2)
        .describe('Idle sway of the head from side to side (breathing, balancing). Unit: meters.'),
      swayRadiansPerSecond: positive.max(20).describe('Speed of the idle sway.'),
    })
    .describe(
      'Low-poly stand-in people (boxes), until character models exist: riders in every bus and people at stops. One draw call per pose, looks picked from each passenger id.',
    ),
  riders: z
    .strictObject({
      unpaidMarker: z
        .strictObject({
          color,
          sizeMeters: positive.max(0.5),
          aboveHeadMeters: positive.max(1),
        })
        .describe('Marker over riders who have not paid, shown only to the receveur of their bus.'),
    })
    .describe('Riders drawn on their seat or standing place in every bus, for every player.'),
  cabin: z
    .strictObject({
      seatWidthMeters: positive.max(1),
      seatDepthMeters: positive.max(1),
      cushionMeters: positive.max(0.3).describe('Thickness of the seat cushion. Unit: meters.'),
      backHeightMeters: positive.max(1.2).describe('Backrest above the cushion. Unit: meters.'),
      backThicknessMeters: positive.max(0.3),
      seatColor: color,
      baseColor: color,
      floorColor: color,
      glow: z
        .number()
        .min(0)
        .max(1)
        .describe('How much the cabin glows on its own (emissive), so it reads in a dark van.'),
      floorLiftMeters: z
        .number()
        .min(0)
        .max(0.05)
        .describe(
          'The floor is drawn this much above its height, so it never flickers into the model. Unit: meters.',
        ),
    })
    .describe(
      'Stand-in cabin of every bus, drawn from its interior data until interior art exists: a seat (cushion and backrest on a base) at each seat place, and the walkable floor. Lit, plus a little glow.',
    ),
  npcs: z
    .strictObject({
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
      minRideMeters: npcMeters(
        'Shortest ride: the destination is at least this far along the route.',
        50_000,
      ),
      maxRideMeters: npcMeters('Longest ride along the route.', 50_000),
      maxWaitSeconds: npcSeconds('A waiting passenger gives up and leaves after this long.', 3600),
      boardRadiusMeters: npcMeters(
        'A bus must stop this close to a waiting passenger to pick them up.',
        100,
      ),
      stoppedSpeedMetersPerSecond: z
        .number()
        .min(0)
        .max(10)
        .describe('A bus at or below this speed counts as stopped. Unit: meters per second.'),
      boardSeconds: npcSeconds(
        'Time a bus must stay stopped next to a passenger for them to get in.',
        60,
      ),
      alightRadiusMeters: npcMeters(
        "A bus must stop this close to a passenger's destination to drop them.",
        200,
      ),
      alightSeconds: npcSeconds(
        'Time a bus must stay stopped at the destination for the passenger to get out.',
        60,
      ),
      requestStopMeters: npcMeters(
        'A riding passenger asks to get off when the bus comes this close to their destination.',
        1000,
      ),
      standInBus: z
        .strictObject({
          variantId: z
            .string()
            .min(1)
            .describe(
              'Line variant every stand-in bus serves (a variant id from shared/data/lines/).',
            ),
          capacity: z
            .number()
            .int()
            .min(1)
            .max(100)
            .describe(
              "Passengers a bus carries when its vehicle has no interior data (otherwise: the interior's number of places).",
            ),
          testCityRoute: z
            .boolean()
            .describe(
              "Serve the generated test city's bus route (the 3D game) instead of variantId.",
            ),
        })
        .describe(
          'Until driving and crews put real buses on the server, every player in the room counts as a bus with these values.',
        ),
    })
    .describe(
      'Passenger NPCs simulated on the server (simulation.ts): they appear along a line, wait or flag the bus down, ride, and get off. Synced to every player.',
    ),
});

export type PassengersConfig = z.infer<typeof passengersConfigSchema>;
/** The `npcs` section: settings of the passenger simulation. */
export type PassengerNpcConfig = PassengersConfig['npcs'];

export const configSchemas = [defineConfigSchema('client', 'passengers', passengersConfigSchema)];
