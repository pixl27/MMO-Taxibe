// Config schema for liveries (M19): shared/config/client/livery.json.
import { defineConfigSchema, z } from '../schema.ts';

export const liveryConfigSchema = z.strictObject({
  defaultSkin: z.string().min(1).describe('Skin id (shared/data/livery/) of a new player.'),
  storageKey: z
    .string()
    .min(1)
    .describe('Browser storage key of the chosen skin (until the server keeps cosmetics).'),
  outlines: z
    .boolean()
    .describe('Draw toon outlines (one more draw call per vehicle part). Off on weak phones.'),
  toon: z
    .strictObject({
      highlightCutoff: z
        .number()
        .min(0)
        .max(1)
        .describe('Highlight drawn where the specular term is above it (hard cel spot).'),
      matcapSky: z
        .tuple([z.number().min(0), z.number().min(0)])
        .describe('Metal look, normals facing up: brightness [at the horizon, extra at the top].'),
      matcapGround: z
        .tuple([z.number().min(0), z.number().min(0)])
        .describe(
          'Metal look, normals facing down: brightness [at the bottom, extra at the horizon].',
        ),
    })
    .describe('Shared by every toon skin (ToonShader4 node group constants).'),
});

export type LiveryConfig = z.infer<typeof liveryConfigSchema>;

export const configSchemas = [defineConfigSchema('client', 'livery', liveryConfigSchema)];
