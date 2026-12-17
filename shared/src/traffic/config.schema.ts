// Config schemas for traffic rules (M11, design notes 1.7). shared/config/client/traffic.json:
// the signs, the traffic lights and when an offense counts; the server runs these rules online
// (rule 16) and the client offline, with the same values. shared/config/server/traffic.json: what
// each offense costs.
import { defineConfigSchema, z } from '../schema.ts';

const positive = z.number().positive();
const share = z.number().min(0).max(1);
const ariary = z.number().int().positive();
const color = z.string().regex(/^#[0-9a-f]{6}$/i);

export const trafficConfigSchema = z.strictObject({
  limitKmh: positive.int().describe('Speed limit in the city. Unit: km/h.'),
  signs: z.strictObject({
    lightChance: share.describe('Four-way crossings with traffic lights.'),
    stopChance: share.describe('Other crossings where one street has stop signs.'),
    speedSignChance: share.describe('Streets between two crossings with a speed limit sign.'),
    speedSignAfter: positive.describe('From the crossing to that sign. Unit: meters.'),
    roadsideInset: positive.describe('From the kerb to a post, on the sidewalk. Unit: meters.'),
    lineGap: positive.describe('From the crossing to the stop line. Unit: meters.'),
  }),
  lights: z.strictObject({
    greenSeconds: positive.describe('Green for one street. Unit: seconds.'),
    orangeSeconds: positive.describe('Then orange, before the other street. Unit: seconds.'),
    redGraceSeconds: z
      .number()
      .nonnegative()
      .describe('Crossing the line this soon after red is no offense (lag). Unit: seconds.'),
  }),
  offenses: z.strictObject({
    toleranceKmh: z.number().nonnegative().describe('Allowed above the limit. Unit: km/h.'),
    speedingSeconds: positive.describe('Too fast for this long is speeding. Unit: seconds.'),
    stoppedKmh: positive.describe('At or below this the vehicle has stopped. Unit: km/h.'),
    stopZone: positive.describe('A stop counts this close before the line. Unit: meters.'),
    wrongWaySeconds: positive.describe('On the wrong side for this long. Unit: seconds.'),
    wrongWayKmh: positive.describe('Slower than this is maneuvering. Unit: km/h.'),
    wrongWayMargin: positive.describe('Past the centre line by this much. Unit: meters.'),
    repeatSeconds: positive.describe(
      'Speeding or wrong side is not fined again sooner. Unit: seconds.',
    ),
    teleportMeters: positive.describe(
      'A longer move in one step is a respawn, not driving. Unit: meters.',
    ),
  }),
  signalWithin: positive.describe('The screen shows the next sign from here. Unit: meters.'),
  visuals: z.strictObject({
    postWidth: positive.describe('Unit: meters.'),
    postHeight: positive.describe('Unit: meters.'),
    plateRadius: positive.describe('Stop and speed limit plates. Unit: meters.'),
    plateTexturePx: z.number().int().positive().describe('Plate texture side. Unit: pixels.'),
    lineWidth: positive.describe('Painted stop line. Unit: meters.'),
    lineHeight: positive.describe('Above the road, like the other markings. Unit: meters.'),
    housingWidth: positive.describe('Traffic light box. Unit: meters.'),
    housingHeight: positive.describe('Traffic light box. Unit: meters.'),
    lampRadius: positive.describe('Unit: meters.'),
    colors: z.strictObject({
      post: color,
      housing: color,
      paint: color,
      signRed: color,
      signWhite: color,
      signInk: color,
      red: color,
      orange: color,
      green: color,
      lampOff: color,
    }),
  }),
});
export type TrafficConfig = z.infer<typeof trafficConfigSchema>;

export const trafficServerConfigSchema = z.strictObject({
  fineAriary: z
    .strictObject({ speeding: ariary, redLight: ariary, stopSign: ariary, wrongWay: ariary })
    .describe('What each offense costs the bus. Unit: whole ariary.'),
});
export type TrafficServerConfig = z.infer<typeof trafficServerConfigSchema>;

export const configSchemas = [
  defineConfigSchema('client', 'traffic', trafficConfigSchema),
  defineConfigSchema('server', 'traffic', trafficServerConfigSchema),
];
