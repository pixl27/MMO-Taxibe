// What clients see of vehicle parts (Colyseus schema, synced in the world room). Short strings
// ("intake:2,turbo:1" and "intake,turbo"): they change a few times per game day.
import { schema, t, type SchemaType } from '@colyseus/schema';
import type { VehicleParts } from './parts.ts';

export const PartsState = schema(
  {
    /** Part ids with the level owned. */
    owned: t.string().default(''),
    fitted: t.string().default(''),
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
