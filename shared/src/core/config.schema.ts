// Schemas for Core's own config domains. Discovered by convention: every module's
// shared/src/<module>/config.schema.ts exports `configSchemas`.
// Each value documents what it does, its unit and its allowed range (CLAUDE.md rule 11).
import { defineConfigSchema, z } from '../schema.ts';

export const loopConfigSchema = z.strictObject({
  fixedStepsPerSecond: z
    .number()
    .int()
    .min(10)
    .max(120)
    .describe('Client simulation steps per second (fixed timestep). Unit: steps per second.'),
  maxFrameSeconds: z
    .number()
    .min(0.05)
    .max(1)
    .describe(
      'Longest gap between frames the loop catches up on, e.g. after the tab was hidden. Longer gaps are skipped instead of simulated. Unit: seconds.',
    ),
});

export const i18nConfigSchema = z
  .strictObject({
    languages: z
      .array(z.string().min(2))
      .min(1)
      .describe('Supported language codes. Every module must have a file for each.'),
    defaultLanguage: z.string().describe('Language used until the player picks one.'),
    fallbackLanguage: z.string().describe('Language used when a text is missing.'),
  })
  .refine((c) => c.languages.includes(c.defaultLanguage), {
    message: 'defaultLanguage must be one of languages',
  })
  .refine((c) => c.languages.includes(c.fallbackLanguage), {
    message: 'fallbackLanguage must be one of languages',
  });

export const serverCoreConfigSchema = z.strictObject({
  shutdownTimeoutSeconds: z
    .number()
    .min(1)
    .max(120)
    .describe(
      'How long modules get to stop cleanly on shutdown before the process exits anyway. Unit: seconds.',
    ),
});

export type LoopConfig = z.infer<typeof loopConfigSchema>;
export type I18nConfig = z.infer<typeof i18nConfigSchema>;
export type ServerCoreConfig = z.infer<typeof serverCoreConfigSchema>;

export const configSchemas = [
  defineConfigSchema('client', 'loop', loopConfigSchema),
  defineConfigSchema('client', 'i18n', i18nConfigSchema),
  defineConfigSchema('server', 'core', serverCoreConfigSchema),
];
