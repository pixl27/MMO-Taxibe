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
  door: z
    .strictObject({
      key: z
        .string()
        .min(1)
        .describe('Key that steps out of the bus or back in (a KeyboardEvent.code, e.g. KeyE).'),
      reachMeters: positive
        .max(3)
        .describe('Farthest from a door a receveur can step through it. Unit: meters.'),
      stoppedSpeedMetersPerSecond: positive
        .max(3)
        .describe('A bus slower than this is stopped: the receveur can step out. Unit: m/s.'),
      catchSpeedMetersPerSecond: positive
        .max(10)
        .describe(
          'Fastest a bus can go while a receveur outside still steps back in (catching the door). Unit: m/s.',
        ),
      speedSlackMetersPerSecond: z
        .number()
        .min(0)
        .max(3)
        .describe('Extra bus speed the server allows for lag. Unit: m/s.'),
      outsideMeters: positive
        .max(3)
        .describe('How far outside the door a receveur lands when stepping out. Unit: meters.'),
      leashMeters: positive
        .max(50)
        .describe(
          'How far from the door a receveur outside can go before the left-behind timer runs. Unit: meters.',
        ),
      leftBehindSeconds: positive
        .max(120)
        .describe(
          'A receveur outside while the bus drives, or beyond the leash, this long is put back aboard. Unit: seconds.',
        ),
    })
    .describe('Stepping out of the bus at stops and back in (design notes 1.20).'),
  figure: z
    .strictObject({
      shirtColor: color.describe('Every receveur wears this, so riders and players spot them.'),
    })
    .describe(
      "How receveurs are drawn: the passengers' stand-in people (sizes in client/passengers.json people), in the receveur's shirt.",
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
