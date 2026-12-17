// Config schema for bus upkeep (M10): shared/config/client/upkeep.json. The vehicle's condition
// (fuel, tyres, brakes, engine heat) is game rules: the server runs it online (rule 16) and the
// client offline, with the same values. Rates are game-scaled (a tank lasts about half an hour of
// driving, not a week), so the player feels them. Design notes 1.8.
import { defineConfigSchema, z } from '../schema.ts';

const positive = z.number().positive();
const share = z.number().min(0).max(1);

export const upkeepConfigSchema = z.strictObject({
  condition: z.strictObject({
    fuel: z.strictObject({
      tankLiters: positive.describe('A full tank. Unit: liters.'),
      litersPerKm: positive.describe('Used per km at full throttle (game scale). Unit: liters.'),
      throttleShare: share.describe('Part of the use per km that follows the throttle.'),
      idleLitersPerMinute: z.number().nonnegative().describe('Engine running. Unit: liters.'),
      reserveLiters: positive.describe('The fuel light comes on below this. Unit: liters.'),
      emptyPower: share.describe('Engine force left with an empty tank (crawls to the garage).'),
    }),
    tyres: z.strictObject({
      wearPerKm: positive.describe('Tyre wear per km driven, 0 to 1 (1: bald).'),
      slipWearPerSecond: positive.describe('Extra wear per second of full skid.'),
      warnAt: share.describe('The tyre light comes on from this wear.'),
      bareGrip: share.describe('Grip factor of bald tyres (new: 1).'),
    }),
    brakes: z.strictObject({
      wearPerSecond: positive.describe('Wear per second of full brake at the reference speed.'),
      referenceKmh: positive.describe('Brake wear grows with speed, relative to this. Unit: km/h.'),
      warnAt: share.describe('The brake light comes on from this wear.'),
      wornForce: share.describe('Brake force factor of fully worn brakes (new: 1).'),
    }),
    engine: z.strictObject({
      normalC: z.number().describe('Warm engine temperature. Unit: °C.'),
      heatPerSecond: positive.describe('Heating at full throttle. Unit: °C per second.'),
      coolingPerSecond: positive.describe(
        'Cooling per second, per °C above normal, standing still.',
      ),
      airflowMs: positive.describe('Speed that doubles the cooling. Unit: m/s.'),
      warnC: z.number().describe('The temperature light comes on. Unit: °C.'),
      limpC: z.number().describe('Overheated: the engine loses power. Unit: °C.'),
      recoverC: z.number().describe('Power comes back once cooled below this. Unit: °C.'),
      limpPower: share.describe('Engine force factor while overheated.'),
    }),
    service: z.strictObject({
      fuelPricePerLiter: z
        .number()
        .int()
        .positive()
        .describe('Fuel at the station, per game liter (scaled like the use). Unit: whole ariary.'),
      repairAriary: z
        .strictObject({
          tyres: z.number().int().positive(),
          brakes: z.number().int().positive(),
          engine: z.number().int().positive(),
        })
        .describe(
          'Full repair price (worn out, or overheated); less wear costs less. Unit: whole ariary.',
        ),
    }),
    skidFullMs: positive.describe('Sideways speed counted as a full skid (server). Unit: m/s.'),
    factorStep: positive.describe('Driving factors change in steps this big (fewer updates).'),
    uiStepsPerSecond: positive.describe('How often the gauges and lights update.'),
  }),
});

export type UpkeepConfig = z.infer<typeof upkeepConfigSchema>;
export type ConditionConfig = UpkeepConfig['condition'];

export const configSchemas = [defineConfigSchema('client', 'upkeep', upkeepConfigSchema)];
