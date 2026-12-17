// What clients see of a vehicle's upkeep (Colyseus schema, synced in the world room): its parts,
// as short strings ("intake:2,turbo:1" and "intake,turbo") that change a few times per game day,
// and whether it is inside the garage (its crew sees the garage too).
import { schema, t, type SchemaType } from '@colyseus/schema';
import type { ConditionFactors, VehicleCondition } from './condition.ts';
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

/**
 * A vehicle's condition as clients see it (M10): whole percents and degrees, so a field changes
 * every few seconds, not every step. The driving factors are sent as the server applies them, so
 * the driver's prediction drives the same vehicle.
 */
export const ConditionState = schema(
  {
    fuelPercent: t.uint8().default(100),
    tyreWearPercent: t.uint8().default(0),
    brakeWearPercent: t.uint8().default(0),
    engineC: t.uint8().default(90),
    overheated: t.boolean().default(false),
    /** Driving factors in hundredths (100: perfect shape). */
    engineForce: t.uint8().default(100),
    grip: t.uint8().default(100),
    brakeForce: t.uint8().default(100),
  },
  'ConditionState',
);
export type ConditionState = SchemaType<typeof ConditionState>;

/** Field name on the world room's state: condition by the session id of the vehicle's driver. */
export const CONDITION_STATE_FIELD = 'vehicleCondition';

const HUNDRED = 100;
const hundredths = (v: number): number => Math.round(v * HUNDRED);

export function writeCondition(
  state: ConditionState,
  condition: VehicleCondition,
  factors: ConditionFactors,
  tankLiters: number,
): void {
  state.fuelPercent = hundredths(condition.fuelLiters / tankLiters);
  state.tyreWearPercent = hundredths(condition.tyreWear);
  state.brakeWearPercent = hundredths(condition.brakeWear);
  state.engineC = Math.round(condition.engineC);
  state.overheated = condition.overheated;
  state.engineForce = hundredths(factors.engineForce);
  state.grip = hundredths(factors.grip);
  state.brakeForce = hundredths(factors.brakeForce);
}

export function readCondition(
  state: Readonly<ConditionState>,
  tankLiters: number,
): { condition: VehicleCondition; factors: ConditionFactors } {
  return {
    condition: {
      fuelLiters: (state.fuelPercent / HUNDRED) * tankLiters,
      tyreWear: state.tyreWearPercent / HUNDRED,
      brakeWear: state.brakeWearPercent / HUNDRED,
      engineC: state.engineC,
      overheated: state.overheated,
    },
    factors: {
      engineForce: state.engineForce / HUNDRED,
      grip: state.grip / HUNDRED,
      brakeForce: state.brakeForce / HUNDRED,
    },
  };
}
