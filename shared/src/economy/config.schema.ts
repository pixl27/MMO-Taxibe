// Config schemas for the economy and day cycle (M9).
//   client/time.json     the game day (clients show the time, so it is not secret)
//   server/economy.json  money values (prices, versement): server only, tuned without updates
import { defineConfigSchema, z } from '../schema.ts';

const HOURS_PER_DAY = 24;

export const timeConfigSchema = z
  .strictObject({
    serviceMinutes: z
      .number()
      .positive()
      .max(600)
      .describe('Real minutes of the service phase, when buses run. Unit: minutes.'),
    nightMinutes: z
      .number()
      .positive()
      .max(600)
      .describe('Real minutes of the night phase (settlement, garage, shops). Unit: minutes.'),
    serviceStartHour: z
      .number()
      .min(0)
      .lt(HOURS_PER_DAY)
      .describe('Game time when service starts (the clock shows it). Unit: hours, 0 to 24.'),
    nightStartHour: z
      .number()
      .min(0)
      .lt(HOURS_PER_DAY)
      .describe('Game time when night starts. Unit: hours, 0 to 24.'),
  })
  .refine((c) => c.nightStartHour > c.serviceStartHour, {
    message: 'nightStartHour must be after serviceStartHour',
  });

export const economyConfigSchema = z.strictObject({
  versementAriary: z
    .number()
    .int()
    .min(0)
    .max(10_000_000)
    .describe(
      'Daily sum a crew owes the bus owner, settled at night, only for days they worked (earned at least one fare). Unit: whole ariary.',
    ),
  fuel: z
    .strictObject({
      pricePerLiterAriary: z
        .number()
        .int()
        .min(0)
        .max(100_000)
        .describe('Diesel price. Unit: whole ariary per liter.'),
      litersPer100Km: z
        .number()
        .min(0)
        .max(100)
        .describe('Fuel a bus uses. Unit: liters per 100 km.'),
    })
    .describe(
      'Fuel cost, charged at night for the distance driven that day (tanks come with M10).',
    ),
  maxCountedSpeedMetersPerSecond: z
    .number()
    .positive()
    .max(200)
    .describe(
      'Moves faster than this between two server steps (resets, respawns) are not counted as distance driven. Unit: meters per second.',
    ),
  standInFareCollection: z
    .boolean()
    .describe(
      'Until the receveur collects fares by hand (M8): each passenger pays the line fare to the bus as they board.',
    ),
});

export type TimeConfig = z.infer<typeof timeConfigSchema>;
export type EconomyConfig = z.infer<typeof economyConfigSchema>;

export const configSchemas = [
  defineConfigSchema('client', 'time', timeConfigSchema),
  defineConfigSchema('server', 'economy', economyConfigSchema),
];
