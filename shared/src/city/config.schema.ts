// Config schema for the generated test city (M20): shared/config/client/city.json.
// A simple street grid to drive in until the real Tana generator (tools/citygen/) exists.
import { defineConfigSchema, z } from '../schema.ts';

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'color like "#bfd1e6"');
const positive = z.number().positive();
const meters = (text: string) => positive.describe(`${text} Unit: meters.`);
const range = (text: string) =>
  z
    .tuple([z.number().int().min(1), z.number().int().min(1)])
    .refine(([min, max]) => min <= max, 'min must not exceed max')
    .describe(`${text} [min, max], both included.`);

export const cityConfigSchema = z.strictObject({
  testCity: z.strictObject({
    seed: z.string().min(1).describe('Same seed, same city (rule 12).'),
    vehicleId: z.string().min(1).describe('Vehicle driven in the city (shared/data/vehicles/).'),
    blocksX: z.number().int().min(1).describe('Blocks along X.'),
    blocksZ: z.number().int().min(1).describe('Blocks along Z.'),
    blockSize: meters('Side of a square block, sidewalk included.'),
    roadWidth: meters('Street width, kerb to kerb.'),
    sidewalkWidth: meters('Sidewalk ring around each block.'),
    sidewalkHeight: meters('Kerb height.'),
    lotsPerSide: range('Building lots along each side of a block.'),
    buildingGap: meters('Gap between two buildings.'),
    floors: range('Building height in floors.'),
    floorHeight: meters('Height of one floor.'),
    parkChance: z.number().min(0).max(1).describe('Share of blocks that are parks (off-road).'),
    marking: z.strictObject({
      dashLength: meters('Length of a centre-line dash.'),
      gapLength: meters('Gap between two dashes.'),
      width: meters('Dash width.'),
      height: meters('Paint thickness above the road.'),
    }),
    wallHeight: meters('Height of the walls around the city.'),
    wallThickness: meters('Thickness of the walls around the city.'),
    groundMargin: meters('Ground beyond the walls, so the edge is out of sight.'),
    colliderThickness: meters('Thickness of the ground collider below the road.'),
    spawnHeight: meters('Height the vehicle is dropped from.'),
    route: z.strictObject({
      blocksX: z.number().int().min(1).describe('Blocks inside the route loop, along X.'),
      blocksZ: z.number().int().min(1).describe('Blocks inside the route loop, along Z.'),
      stops: z
        .number()
        .int()
        .min(2)
        .describe('Stops on the loop, terminus included; at most one per block side.'),
      signInset: meters('Stop sign distance from the kerb, on the sidewalk.'),
      spawnBehind: meters('The vehicle starts this far before the terminus, on its lane.'),
    }),
    colors: z.strictObject({
      road: color,
      sidewalk: color,
      park: color,
      marking: color,
      wall: color,
      buildings: z.array(color).min(1).describe('Wall colors, picked per building.'),
      roofShade: z.number().min(0).max(1).describe('Roof brightness compared to the walls.'),
    }),
  }),
});

export type CityConfig = z.infer<typeof cityConfigSchema>;

export const configSchemas = [defineConfigSchema('client', 'city', cityConfigSchema)];
