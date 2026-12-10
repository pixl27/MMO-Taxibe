// Config schema for passengers and bus runs (M7): shared/config/client/passengers.json.
// Client side for now: there is no game server room yet, so the client runs the shared rules
// (run.ts). The server reuses the same rules when runs move there (rule 16).
import { defineConfigSchema, z } from '../schema.ts';

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'color like "#bfd1e6"');
const positive = z.number().positive();
const meters = (text: string) => positive.describe(`${text} Unit: meters.`);
const seconds = (text: string) => positive.describe(`${text} Unit: seconds.`);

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
    acceptKeys: z
      .array(z.string().min(1))
      .min(1)
      .describe('Keyboard codes (KeyboardEvent.code) that accept the route at the terminus.'),
  }),
  visuals: z.strictObject({
    personHeight: meters('Height of a waiting person.'),
    personRadius: meters('Radius of a waiting person.'),
    personSpacing: meters('Gap between two people in the queue at a stop.'),
    lingerSeconds: seconds('How long people who got off stay visible at the stop.'),
    personColors: z.array(color).min(1).describe('Clothes colors, picked per passenger.'),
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
});

export type PassengersConfig = z.infer<typeof passengersConfigSchema>;

export const configSchemas = [defineConfigSchema('client', 'passengers', passengersConfigSchema)];
