// Schema for skins (M19). Files: shared/data/livery/<id>.json, one per skin. A skin is a look
// per livery slot (slots.ts): either PBR (lit like the rest of the world) or toon (flat cel
// shading with a hard highlight, dark edges and an outline, ported from the ToonShader4 values
// of the van-body.blend file). Code never hard-codes a skin (CLAUDE.md rule 10).
import { ANY_DATA_FILE, defineDataSchema, z } from '../schema.ts';
import { LIVERY_SLOTS } from './slots.ts';

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lowercase letters, digits and dashes');
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'sRGB color like "#f5c414"');
const unit = z.number().min(0).max(1);
const slot = z.enum(LIVERY_SLOTS);

const pbrLook = z.strictObject({
  color,
  metalness: unit,
  roughness: unit,
  opacity: unit.optional().describe('Below 1: see-through (glass, lights). Default 1.'),
  clearcoat: unit.optional().describe('Varnish layer on top (paint). Default 0.'),
  emissive: color.optional().describe('Glow color (lights).'),
  emissiveIntensity: z.number().min(0).optional().describe('Glow strength. Default 1.'),
});

const toonLook = z.strictObject({
  color: color.describe('Lit side.'),
  shade: color.describe('Side away from the sun.'),
  ambient: color.describe('Added everywhere (sky light).'),
  specular: unit.describe('Strength of the hard highlight.'),
  specularColor: color,
  specularSize: z.number().positive().max(1).describe('Highlight size: bigger is a wider spot.'),
  matcap: unit.describe('Metal look: blend toward a reflected sky and ground gradient.'),
});

const name = z.string().regex(/^livery\.skins\.[a-zA-Z0-9]+$/, 'key in shared/i18n/livery/');

const pbrSkin = z.strictObject({
  id,
  nameKey: name,
  shading: z.literal('pbr'),
  slots: z.partialRecord(slot, pbrLook).describe('A slot left out keeps the model material.'),
});

const toonSkin = z.strictObject({
  id,
  nameKey: name,
  shading: z.literal('toon'),
  light: z.strictObject({
    threshold: z.number().min(-1).max(1).describe('Lit where the sun angle cosine is above it.'),
    softness: unit.describe('Width of the light to shadow step (0: hard).'),
  }),
  edge: z
    .strictObject({
      bias: z
        .number()
        .positive()
        .describe('Edge-on amount = (1 - |cos view angle|) ^ bias: below 1 widens the edges.'),
      start: unit,
      end: unit,
      color,
    })
    .describe('Darkens surfaces seen edge-on, from start to end of the edge-on amount.'),
  outline: z
    .strictObject({
      width: z.number().positive().describe('Unit: meters.'),
      color,
    })
    .nullable()
    .describe('Ink line around the vehicle (inverted hull), or null for none.'),
  slots: z.partialRecord(slot, toonLook).describe('A slot left out keeps the model material.'),
});

export const skinSchema = z.discriminatedUnion('shading', [pbrSkin, toonSkin]);

export type Skin = z.infer<typeof skinSchema>;
export type PbrSkin = z.infer<typeof pbrSkin>;
export type ToonSkin = z.infer<typeof toonSkin>;
export type PbrLook = z.infer<typeof pbrLook>;
export type ToonLook = z.infer<typeof toonLook>;

/** Checks across files: each id matches its file name, edges go up. */
export function checkSkinsData(files: ReadonlyMap<string, unknown>): string[] {
  const problems: string[] = [];
  for (const [file, value] of files) {
    const skin = value as Skin;
    if (skin.id !== file) problems.push(`${file}.json: id "${skin.id}" must match the file name`);
    if (skin.shading === 'toon' && skin.edge.end <= skin.edge.start) {
      problems.push(`${file}.json: edge.end must be above edge.start`);
    }
  }
  return problems;
}

export const dataSchemas = [
  defineDataSchema({
    module: 'livery',
    files: { [ANY_DATA_FILE]: skinSchema },
    check: checkSkinsData,
  }),
];
