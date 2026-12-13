// What clients see of vehicle looks (Colyseus schema, synced in the world room), so every player
// sees each bus in its skin (M19). Changes a few times per game day.
import { schema, t, type SchemaType } from '@colyseus/schema';

export const LiveryState = schema(
  {
    /** Skin id (shared/data/livery/); '' for the vehicle's default look. */
    skin: t.string().default(''),
  },
  'LiveryState',
);
export type LiveryState = SchemaType<typeof LiveryState>;

/** Field name on the world room's state: looks by the session id of the vehicle's driver. */
export const LIVERIES_STATE_FIELD = 'liveries';
