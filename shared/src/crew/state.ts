// What clients see of crews (Colyseus schemas, synced in the world room, design notes 1.20). A
// bus is separate from the players in it: its vehicle type and who holds each role.
import { schema, t, type SchemaType } from '@colyseus/schema';

export const BusState = schema(
  {
    /** Vehicle type: shared/data/vehicles/<id>.json and its interior. */
    vehicleId: t.string(),
    /** Session id holding each role, by role id ('driver', and any registered role). */
    crew: t.map('string'),
    /** False while a crew member who collects fares by hand is on board. */
    collectsOnBoarding: t.boolean().default(true),
  },
  'BusState',
);
export type BusState = SchemaType<typeof BusState>;

/** Field name on the world room's state: buses by bus id. */
export const BUSES_STATE_FIELD = 'buses';
