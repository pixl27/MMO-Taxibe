// Sound manifests (M14, design-notes 1.12): shared/data/audio/<group>.json.
// The game plays sounds by id. Each id maps to a procedural generator with its settings, or to an
// audio file. Replacing a sound = changing its manifest entry, never the code.
import { ANY_DATA_FILE, defineDataSchema, z } from '../schema.ts';

const soundId = z
  .string()
  .regex(/^[a-z][a-zA-Z0-9]*(\.[a-z][a-zA-Z0-9]*)+$/, 'e.g. "vehicle.skid"');
const seconds = z
  .number()
  .positive()
  .max(10)
  .describe('Length of the generated sound. Unit: seconds.');
const seed = z.number().int().describe('Random seed: the same seed always makes the same sound.');
const hertz = z.number().positive().max(20000).describe('Unit: hertz.');

export const proceduralSourceSchema = z.discriminatedUnion('recipe', [
  z.strictObject({
    type: z.literal('procedural'),
    recipe: z.literal('diesel'),
    /** Four-stroke engine sound, recorded at recordedRpm. */
    params: z.strictObject({
      recordedRpm: z.number().positive().describe('Engine speed of the loop. Unit: rpm.'),
      firingsPerRevolution: z.number().positive().describe('2 for a four-cylinder four-stroke.'),
      cycles: z.number().int().min(1).describe('Firing cycles in the loop (for a seamless loop).'),
      load: z.number().min(0).max(1).describe('0 = coasting, 1 = full throttle.'),
      seed,
    }),
  }),
  z.strictObject({
    type: z.literal('procedural'),
    recipe: z.literal('tones'),
    /** Sum of sine waves (e.g. a turbo whine). */
    params: z.strictObject({
      seconds,
      partials: z
        .array(z.strictObject({ frequency: hertz, amplitude: z.number().min(0).max(1) }))
        .min(1),
    }),
  }),
  z.strictObject({
    type: z.literal('procedural'),
    recipe: z.literal('squeal'),
    /** Tyre screech: filtered noise plus a wobbling tone. */
    params: z.strictObject({ seconds, seed, frequency: hertz }),
  }),
  z.strictObject({
    type: z.literal('procedural'),
    recipe: z.literal('rumble'),
    /** Rolling road and wind (brownish noise). */
    params: z.strictObject({
      seconds,
      seed,
      crossfadeSeconds: z.number().positive().describe('Blend at the loop point. Unit: seconds.'),
    }),
  }),
  z.strictObject({
    type: z.literal('procedural'),
    recipe: z.literal('thud'),
    /** Impact: a low decaying tone with a noise burst. */
    params: z.strictObject({ seconds, seed, frequency: hertz }),
  }),
]);

export const fileSourceSchema = z.strictObject({
  type: z.literal('file'),
  url: z.string().regex(/^sounds\/[a-z0-9/_.-]+\.(ogg|mp3|m4a|wav)$/, 'path under client/public/'),
});

export const soundSchema = z.strictObject({
  id: soundId,
  loop: z.boolean(),
  /** For engine loops: the rpm the sound was made at, so pitch = rpm / baseRpm. */
  baseRpm: z.number().positive().optional(),
  source: z.union([proceduralSourceSchema, fileSourceSchema]),
});

export const soundManifestSchema = z.strictObject({ sounds: z.array(soundSchema).min(1) });

export type ProceduralSource = z.infer<typeof proceduralSourceSchema>;
export type SoundSource = z.infer<typeof soundSchema>['source'];
export type Sound = z.infer<typeof soundSchema>;
export type SoundManifest = z.infer<typeof soundManifestSchema>;

/** Sound ids are unique across all manifests. */
export function checkAudioData(files: ReadonlyMap<string, unknown>): string[] {
  const problems: string[] = [];
  const seen = new Map<string, string>();
  for (const [file, value] of files) {
    for (const sound of (value as SoundManifest).sounds) {
      const previous = seen.get(sound.id);
      if (previous) problems.push(`${file}.json: sound "${sound.id}" already in ${previous}.json`);
      seen.set(sound.id, file);
    }
  }
  return problems;
}

export const dataSchemas = [
  defineDataSchema({
    module: 'audio',
    files: { [ANY_DATA_FILE]: soundManifestSchema },
    check: checkAudioData,
  }),
];
