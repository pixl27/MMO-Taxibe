// The vehicle's condition (M10, design notes 1.8): fuel, tyre wear, brake wear and engine heat.
// Pure and shared: the server runs it for every van online (rule 16), the client offline. It
// really changes the driving: an empty tank or an overheated engine loses power, bald tyres
// grip less, worn brakes stop longer. The driving values change in steps (factorStep) so the
// vehicle is retuned a few times per drive, not every frame.
import type { VehicleSpec } from '../vehicles/index.ts';
import type { ConditionConfig } from './config.schema.ts';
import { specWithEffects } from './stats.ts';

export interface VehicleCondition {
  /** Unit: liters. */
  fuelLiters: number;
  /** 0 new to 1 bald. */
  tyreWear: number;
  /** 0 new to 1 worn out. */
  brakeWear: number;
  /** Unit: °C. */
  engineC: number;
  /** Lost power past limpC; true until it cools below recoverC. */
  overheated: boolean;
}

/** What the vehicle did during one step. */
export interface ConditionInput {
  readonly dtSeconds: number;
  /** Unit: m/s (either way). */
  readonly speedMs: number;
  /** 0 to 1. */
  readonly throttle: number;
  /** 0 to 1. */
  readonly brake: number;
  /** Skid, 0 to 1. */
  readonly slip: number;
}

/** Skill savings, percent (skills module totals); missing ones are 0. */
export type ConditionSavings = Readonly<
  Partial<Record<'fuelSaving' | 'tireSaving' | 'brakeSaving' | 'wearSaving' | 'heatSaving', number>>
>;

/** Driving value factors: 1 is a vehicle in perfect shape. */
export interface ConditionFactors {
  readonly engineForce: number;
  readonly grip: number;
  readonly brakeForce: number;
}

export type ConditionWarning = 'fuel' | 'tyres' | 'brakes' | 'engineHot' | 'engine';

const METERS_PER_KM = 1000;
const SECONDS_PER_MINUTE = 60;
const KMH_PER_MS = 3.6;
const PERCENT = 100;

export const PERFECT: ConditionFactors = { engineForce: 1, grip: 1, brakeForce: 1 };

/** Full tank, new tyres and brakes, warm engine (also what a garage service gives). */
export function freshCondition(cfg: ConditionConfig): VehicleCondition {
  return {
    fuelLiters: cfg.fuel.tankLiters,
    tyreWear: 0,
    brakeWear: 0,
    engineC: cfg.engine.normalC,
    overheated: false,
  };
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const keep = (saving = 0): number => 1 - clamp01(saving / PERCENT);

/** One step of use: burns fuel, wears tyres and brakes, heats or cools the engine. */
export function stepCondition(
  state: VehicleCondition,
  input: ConditionInput,
  cfg: ConditionConfig,
  savings: ConditionSavings = {},
): void {
  const dt = Math.max(0, input.dtSeconds);
  const speed = Math.abs(input.speedMs);
  const km = (speed * dt) / METERS_PER_KM;
  const throttle = clamp01(input.throttle);
  const { fuel, tyres, brakes, engine } = cfg;

  const perKm = fuel.litersPerKm * (1 - fuel.throttleShare + fuel.throttleShare * throttle);
  const burnt = perKm * km + (fuel.idleLitersPerMinute * dt) / SECONDS_PER_MINUTE;
  state.fuelLiters = Math.max(0, state.fuelLiters - burnt * keep(savings.fuelSaving));

  const wear = keep(savings.wearSaving);
  const tyreUse = tyres.wearPerKm * km + tyres.slipWearPerSecond * clamp01(input.slip) * dt;
  state.tyreWear = clamp01(state.tyreWear + tyreUse * keep(savings.tireSaving) * wear);

  const brakeUse =
    brakes.wearPerSecond * clamp01(input.brake) * ((speed * KMH_PER_MS) / brakes.referenceKmh) * dt;
  state.brakeWear = clamp01(state.brakeWear + brakeUse * keep(savings.brakeSaving) * wear);

  const running = state.fuelLiters > 0 ? 1 : 0;
  const heat = engine.heatPerSecond * throttle * running * keep(savings.heatSaving);
  const above = Math.max(0, state.engineC - engine.normalC);
  const cooling = engine.coolingPerSecond * above * (1 + speed / engine.airflowMs);
  state.engineC = Math.max(engine.normalC, state.engineC + (heat - cooling) * dt);
  if (state.engineC >= engine.limpC) state.overheated = true;
  else if (state.engineC < engine.recoverC) state.overheated = false;
}

const stepped = (value: number, step: number): number => Math.round(value / step) * step;

/** What the condition does to the driving, in steps of factorStep. */
export function conditionFactors(state: VehicleCondition, cfg: ConditionConfig): ConditionFactors {
  const { fuel, tyres, brakes, engine, factorStep } = cfg;
  let engineForce = 1;
  if (state.fuelLiters <= 0) engineForce = Math.min(engineForce, fuel.emptyPower);
  if (state.overheated) engineForce = Math.min(engineForce, engine.limpPower);
  return {
    engineForce,
    grip: stepped(1 - (1 - tyres.bareGrip) * state.tyreWear, factorStep),
    brakeForce: stepped(1 - (1 - brakes.wornForce) * state.brakeWear, factorStep),
  };
}

export const sameFactors = (a: ConditionFactors, b: ConditionFactors): boolean =>
  a.engineForce === b.engineForce && a.grip === b.grip && a.brakeForce === b.brakeForce;

/** The vehicle (already with its parts) as its condition lets it drive. */
export function specWithCondition(spec: VehicleSpec, factors: ConditionFactors): VehicleSpec {
  return sameFactors(factors, PERFECT) ? spec : specWithEffects(spec, [factors]);
}

/** Dashboard lights on now. */
export function conditionWarnings(
  state: VehicleCondition,
  cfg: ConditionConfig,
): ConditionWarning[] {
  const on: ConditionWarning[] = [];
  if (state.fuelLiters < cfg.fuel.reserveLiters) on.push('fuel');
  if (state.tyreWear >= cfg.tyres.warnAt) on.push('tyres');
  if (state.brakeWear >= cfg.brakes.warnAt) on.push('brakes');
  if (state.engineC >= cfg.engine.warnC) on.push('engineHot');
  if (state.overheated || state.fuelLiters <= 0) on.push('engine');
  return on;
}
