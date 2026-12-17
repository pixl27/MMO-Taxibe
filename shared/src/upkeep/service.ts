// Service of a vehicle (M10, design notes 1.8): filling up at the fuel station and repairing tyres,
// brakes or the engine at the garage. Pure and shared: the client shows the prices, the server
// checks the place and takes the money (rule 16). Prices follow what is done: a half-full tank
// costs half a fill, half-worn tyres half a set.
import type { VehicleCondition } from './condition.ts';
import type { ConditionConfig } from './config.schema.ts';

export const REPAIR_KINDS = ['tyres', 'brakes', 'engine'] as const;
export type RepairKind = (typeof REPAIR_KINDS)[number];

/** Fuel missing to fill the tank, and its price. Unit: liters, whole ariary. */
export function refuelQuote(
  state: VehicleCondition,
  cfg: ConditionConfig,
): { readonly liters: number; readonly price: number } {
  const liters = Math.max(0, cfg.fuel.tankLiters - state.fuelLiters);
  return { liters, price: Math.ceil(liters * cfg.service.fuelPricePerLiter) };
}

export function refuel(state: VehicleCondition, cfg: ConditionConfig): void {
  state.fuelLiters = cfg.fuel.tankLiters;
}

/** How much a repair has to do, 0 (nothing) to 1. */
function damage(state: VehicleCondition, kind: RepairKind, cfg: ConditionConfig): number {
  if (kind === 'tyres') return state.tyreWear;
  if (kind === 'brakes') return state.brakeWear;
  const { normalC, limpC } = cfg.engine;
  const heat = Math.min(1, Math.max(0, (state.engineC - normalC) / (limpC - normalC)));
  return state.overheated ? 1 : heat;
}

/** Price of a repair now (0: nothing to repair). Unit: whole ariary. */
export function repairPrice(
  state: VehicleCondition,
  kind: RepairKind,
  cfg: ConditionConfig,
): number {
  return Math.ceil(damage(state, kind, cfg) * cfg.service.repairAriary[kind]);
}

export function repair(state: VehicleCondition, kind: RepairKind, cfg: ConditionConfig): void {
  if (kind === 'tyres') state.tyreWear = 0;
  else if (kind === 'brakes') state.brakeWear = 0;
  else {
    state.engineC = cfg.engine.normalC;
    state.overheated = false;
  }
}
