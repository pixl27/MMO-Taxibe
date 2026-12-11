// Config schema for crews (M8): server/crew.json.
import { defineConfigSchema, z } from '../schema.ts';

export const crewServerConfigSchema = z.strictObject({
  busVehicleId: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .describe('Vehicle type of the bus a driver gets (shared/data/vehicles/<id>.json).'),
  emptyBusGraceSeconds: z
    .number()
    .positive()
    .max(600)
    .describe(
      "How long a bus whose driver dropped waits, stopped, before it is emptied (paid riders refunded). Keep it at most networking's reconnectSeconds: a driver who is not back by then has left. Unit: seconds.",
    ),
  stopSpeedMetersPerSecond: z
    .number()
    .positive()
    .max(5)
    .describe(
      'Below this forward speed a stopping bus holds with the handbrake instead of braking. Unit: m/s.',
    ),
});

export type CrewServerConfig = z.infer<typeof crewServerConfigSchema>;

export const configSchemas = [defineConfigSchema('server', 'crew', crewServerConfigSchema)];
