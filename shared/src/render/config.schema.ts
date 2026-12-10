// Config schema for rendering (M3): shared/config/client/render.json.
import { defineConfigSchema, z } from '../schema.ts';

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'color like "#bfd1e6"');
const positive = z.number().positive();

export const renderConfigSchema = z.strictObject({
  maxPixelRatio: positive.describe('Caps the screen pixel ratio (cost grows with its square).'),
  antialias: z.boolean().describe('Smooth edges (MSAA). Costly on low-end phones.'),
  exposure: positive.describe('Tone mapping exposure (1 = neutral).'),
  skyColor: color.describe('Background color.'),
  fog: z.strictObject({
    color,
    density: z.number().min(0).describe('Exponential fog density. Unit: 1/meter.'),
  }),
  ambient: z.strictObject({
    skyColor: color,
    groundColor: color,
    intensity: z.number().min(0),
  }),
  sun: z.strictObject({
    color,
    intensity: z.number().min(0),
    elevationDegrees: z.number().min(0).max(90).describe('Height of the sun. Unit: degrees.'),
    azimuthDegrees: z.number().min(-180).max(180).describe('Direction of the sun. Unit: degrees.'),
    distance: positive.describe('Distance of the light from what it follows. Unit: meters.'),
  }),
  shadows: z.strictObject({
    enabled: z.boolean(),
    mapSize: z.number().int().min(256).max(4096).describe('Shadow texture size. Unit: pixels.'),
    range: positive.describe('Half-width of the shadowed area around the focus. Unit: meters.'),
    bias: z.number().describe('Shadow acne fix (small negative number).'),
    normalBias: z.number().min(0).describe('Shadow acne fix along normals. Unit: meters.'),
  }),
});

export type RenderConfig = z.infer<typeof renderConfigSchema>;

export const configSchemas = [defineConfigSchema('client', 'render', renderConfigSchema)];
