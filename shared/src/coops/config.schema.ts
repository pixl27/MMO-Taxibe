// Config schema for cooperatives (M17): shared/config/client/coops.json. The house itself and
// its door are city places (shared/config/client/city.json).
import { defineConfigSchema, z } from '../schema.ts';

export const coopsConfigSchema = z.strictObject({
  storageKey: z
    .string()
    .min(1)
    .describe('Browser storage key of the cooperative joined (until the server keeps it).'),
});

export type CoopsConfig = z.infer<typeof coopsConfigSchema>;

export const configSchemas = [defineConfigSchema('client', 'coops', coopsConfigSchema)];
