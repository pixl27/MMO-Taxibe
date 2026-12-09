// Config schema for audio (M14): shared/config/client/audio.json.
import { defineConfigSchema, z } from '../schema.ts';

const gain = z.number().min(0).max(2);
const soundId = z.string().min(1).describe('Sound id from shared/data/audio/.');

export const audioConfigSchema = z.strictObject({
  masterVolume: z.number().min(0).max(1),
  sampleRate: z
    .number()
    .int()
    .min(8000)
    .max(48000)
    .describe('Rate of generated sounds: lower = less memory and CPU. Unit: hertz.'),
  vehicle: z.strictObject({
    sounds: z.strictObject({
      engineOnLoad: soundId,
      engineOffLoad: soundId,
      turbo: soundId,
      skid: soundId,
      road: soundId,
      impact: soundId,
    }),
    engine: z.strictObject({
      pitchMin: z.number().positive(),
      pitchMax: z.number().positive(),
      onLoadBase: gain.describe('On-load volume at idle.'),
      onLoadRpm: gain.describe('On-load volume added at redline.'),
      onLoadGain: gain,
      offLoadBase: gain.describe('Off-load volume at idle.'),
      offLoadRpm: gain.describe('Off-load volume added at redline.'),
      offLoadCut: gain.describe('Off-load volume removed at full load.'),
      offLoadGain: gain,
    }),
    turbo: z.strictObject({
      pitchBase: z.number().positive(),
      pitchRpm: z.number().min(0).describe('Pitch added at redline.'),
      pitchMin: z.number().positive(),
      pitchMax: z.number().positive(),
      gain,
    }),
    skid: z.strictObject({
      gain,
      pitchBase: z.number().positive(),
      pitchRange: z.number().min(0).describe('Pitch added at pitchFullSpeedKmh.'),
      pitchFullSpeedKmh: z.number().positive().describe('Unit: km/h.'),
      smoothingRate: z.number().positive().describe('How fast the squeal follows. Unit: 1/second.'),
    }),
    road: z.strictObject({
      base: gain.describe('Volume when rolling slowly.'),
      gain: gain.describe('Volume added at full speed.'),
      exponent: z.number().positive().describe('Curve of volume against speed.'),
      fullSpeedKmh: z.number().positive().describe('Unit: km/h.'),
      pitchBase: z.number().positive(),
      pitchRange: z.number().min(0),
      airborneMinSpeedKmh: z
        .number()
        .min(0)
        .describe('Wind heard in the air above this. Unit: km/h.'),
    }),
    impact: z.strictObject({
      minVolume: gain,
      pitchMin: z.number().positive(),
      pitchMax: z.number().positive(),
    }),
  }),
});

export type AudioConfig = z.infer<typeof audioConfigSchema>;

export const configSchemas = [defineConfigSchema('client', 'audio', audioConfigSchema)];
