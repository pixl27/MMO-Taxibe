// Config schema for lines (M6). Values: shared/config/client/lines.json.
import { defineConfigSchema, z } from '../schema.ts';
import { lonLatSchema } from './data.schema.ts';

export const linesConfigSchema = z.strictObject({
  worldOrigin: lonLatSchema.describe(
    'Map point [longitude, latitude] placed at game position (0, 0). Line stops and routes are converted to meters around it. MVP: the first stop of the test circuit, so players spawn there.',
  ),
});

export type LinesConfig = z.infer<typeof linesConfigSchema>;

export const configSchemas = [defineConfigSchema('client', 'lines', linesConfigSchema)];
