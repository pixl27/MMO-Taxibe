// Config schema for crews (M8): server/crew.json.
import { defineConfigSchema, z } from '../schema.ts';

export const crewServerConfigSchema = z.strictObject({
  busVehicleId: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .describe('Vehicle type of the bus a driver gets (shared/data/vehicles/<id>.json).'),
});

export type CrewServerConfig = z.infer<typeof crewServerConfigSchema>;

export const configSchemas = [defineConfigSchema('server', 'crew', crewServerConfigSchema)];
