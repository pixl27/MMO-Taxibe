// What clients see of a vehicle's upkeep (Colyseus schema, synced in the world room): its parts,
// as short strings ("intake:2,turbo:1" and "intake,turbo") that change a few times per game day,
// and whether it is inside the garage (its crew sees the garage too).
import { schema, t, type SchemaType } from '@colyseus/schema';
import type { VehicleParts } from './parts.ts';

export const PartsState = schema(
  {
    /** Part ids with the level owned. */
    owned: t.string().default(''),
    fitted: t.string().default(''),
    /** Its driver is inside the garage (checked at the door by the server). */
    inGarage: t.boolean().default(false),
  },
  'PartsState',
);
export type PartsState = SchemaType<typeof PartsState>;

/** Field name on the world room's state: parts by the session id of the vehicle's driver. */
export const PARTS_STATE_FIELD = 'vehicleParts';

const items = (joined: string): string[] => (joined === '' ? [] : joined.split(','));

export function writeParts(state: PartsState, parts: VehicleParts): void {
  state.owned = Object.entries(parts.owned)
    .map(([id, level]) => `${id}:${level}`)
    .join(',');
  state.fitted = parts.fitted.join(',');
}

export function readParts(state: Readonly<Pick<PartsState, 'owned' | 'fitted'>>): VehicleParts {
  const owned = items(state.owned).map((item): [string, number] => {
    const [id = '', level] = item.split(':');
    return [id, Number(level)];
  });
  return { owned: Object.fromEntries(owned), fitted: items(state.fitted) };
}
