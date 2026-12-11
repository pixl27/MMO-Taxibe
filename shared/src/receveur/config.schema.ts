// Config schema for the receveur (M30): client/receveur.json (clients move and aim with the same
// values the server checks with, so they are not secret).
import { defineConfigSchema, z } from '../schema.ts';

const positive = z.number().positive();
const color = z.string().regex(/^#[0-9a-f]{6}$/, 'a color like #a0b1c2');

export const receveurConfigSchema = z.strictObject({
  walkSpeedMetersPerSecond: positive
    .max(10)
    .describe('First-person walking speed inside the bus. Unit: m/s.'),
  eyeHeight: positive.max(3).describe('Eye height above the cabin floor. Unit: meters.'),
  reachMeters: positive
    .max(5)
    .describe(
      'Farthest a passenger can be to collect their fare (eye to passenger). Unit: meters.',
    ),
  reachSlackMeters: z
    .number()
    .min(0)
    .max(2)
    .describe(
      'Extra reach the server allows for lag between what the client saw and the server state. Unit: meters.',
    ),
  maxCollectsPerSecond: positive
    .max(20)
    .describe('Fare collections a receveur can send per second; more are refused.'),
  poseSendsPerSecond: positive
    .max(30)
    .describe('How often a walking receveur sends where they stand (only while it changes).'),
  pitchLimitRadians: positive
    .max(1.5)
    .describe('Farthest a receveur looks up or down in first person. Unit: radians.'),
  figure: z
    .strictObject({
      heightMeters: positive.max(2.5),
      radiusMeters: positive.max(0.6),
      color,
    })
    .describe('Stand-in figure drawn for a receveur inside their bus, until characters exist.'),
  riders: z
    .strictObject({
      standingHeightMeters: positive.max(2.5),
      seatedHeightMeters: positive
        .max(2)
        .describe('From the seat to the top of the head. Unit: meters.'),
      radiusMeters: positive.max(0.6),
      unpaidColor: color,
      paidColor: color,
    })
    .describe(
      "Stand-in figures for the riders of the receveur's own bus, drawn in first person (until characters exist).",
    ),
  outline: z
    .strictObject({
      thicknessMeters: positive.max(0.2),
      collectableColor: color.describe('The rider under the pointer can be collected.'),
      refusedColor: color.describe('Out of reach, already paid, or refused by the server.'),
      refusedFlashSeconds: positive.max(3).describe('How long a refusal shows. Unit: seconds.'),
    })
    .describe('Outline around the rider under the pointer.'),
  crosshair: z
    .strictObject({
      sizePixels: positive.max(40),
      color,
    })
    .describe(
      'Dot at the centre of the view while the PC pointer is captured (what a click aims at).',
    ),
  tap: z
    .strictObject({
      maxMovePixels: positive.max(100),
      maxSeconds: positive.max(2),
    })
    .describe('A touch counts as a tap (collect) rather than a look drag within these limits.'),
});

export type ReceveurConfig = z.infer<typeof receveurConfigSchema>;

export const configSchemas = [defineConfigSchema('client', 'receveur', receveurConfigSchema)];
