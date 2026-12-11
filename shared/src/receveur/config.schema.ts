// Config schema for the receveur (M30): client/receveur.json (clients move and aim with the same
// values the server checks with, so they are not secret).
import { defineConfigSchema, z } from '../schema.ts';

const positive = z.number().positive();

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
      color: z.string().regex(/^#[0-9a-f]{6}$/),
    })
    .describe('Stand-in figure drawn for a receveur inside their bus, until characters exist.'),
});

export type ReceveurConfig = z.infer<typeof receveurConfigSchema>;

export const configSchemas = [defineConfigSchema('client', 'receveur', receveurConfigSchema)];
