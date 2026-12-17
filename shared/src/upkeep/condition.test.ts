import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { VehicleSpec } from '../vehicles/index.ts';
import {
  conditionFactors,
  conditionWarnings,
  freshCondition,
  PERFECT,
  specWithCondition,
  stepCondition,
  type ConditionInput,
} from './condition.ts';
import type { UpkeepConfig } from './config.schema.ts';

const { condition: cfg } = JSON.parse(
  readFileSync(new URL('../../config/client/upkeep.json', import.meta.url), 'utf8'),
) as UpkeepConfig;
const van = JSON.parse(
  readFileSync(new URL('../../data/vehicles/van.json', import.meta.url), 'utf8'),
) as VehicleSpec;

const drive = (input: Partial<ConditionInput>, seconds: number, savings = {}) => {
  const state = freshCondition(cfg);
  const step = { dtSeconds: 0.1, speedMs: 15, throttle: 0.5, brake: 0, slip: 0, ...input };
  for (let t = 0; t < seconds; t += step.dtSeconds) stepCondition(state, step, cfg, savings);
  return state;
};

describe('vehicle condition', () => {
  it('starts in perfect shape and drives like the vehicle', () => {
    const state = freshCondition(cfg);
    expect(conditionFactors(state, cfg)).toEqual(PERFECT);
    expect(conditionWarnings(state, cfg)).toEqual([]);
    expect(specWithCondition(van, PERFECT)).toBe(van);
  });

  it('burns more fuel with more throttle, less with a fuel skill', () => {
    const soft = drive({ throttle: 0.2 }, 60);
    const hard = drive({ throttle: 1 }, 60);
    const saved = drive({ throttle: 1 }, 60, { fuelSaving: 12 });
    expect(hard.fuelLiters).toBeLessThan(soft.fuelLiters);
    expect(saved.fuelLiters).toBeGreaterThan(hard.fuelLiters);
  });

  it('loses power with an empty tank and lights the fuel and engine lights', () => {
    const state = drive({ throttle: 1, speedMs: 25 }, 3600);
    expect(state.fuelLiters).toBe(0);
    expect(conditionFactors(state, cfg).engineForce).toBe(cfg.fuel.emptyPower);
    expect(conditionWarnings(state, cfg)).toEqual(expect.arrayContaining(['fuel', 'engine']));
  });

  it('overheats when pushed slowly, and recovers only once cooled', () => {
    const state = drive({ throttle: 1, speedMs: 2 }, 300);
    expect(state.overheated).toBe(true);
    expect(conditionFactors(state, cfg).engineForce).toBe(cfg.engine.limpPower);
    const cool = { dtSeconds: 0.1, speedMs: 15, throttle: 0, brake: 0, slip: 0 };
    stepCondition(state, { ...cool, dtSeconds: 1 }, cfg);
    expect(state.overheated).toBe(true); // still above recoverC
    for (let t = 0; t < 600; t++) stepCondition(state, cool, cfg);
    expect(state.overheated).toBe(false);
  });

  it('wears tyres faster when skidding and brakes when braking hard at speed', () => {
    expect(drive({ slip: 1 }, 60).tyreWear).toBeGreaterThan(drive({}, 60).tyreWear);
    expect(drive({ brake: 1, speedMs: 25 }, 60).brakeWear).toBeGreaterThan(
      drive({ brake: 0.3, speedMs: 10 }, 60).brakeWear,
    );
  });

  it('turns wear into less grip and brake force, in steps', () => {
    const state = { ...freshCondition(cfg), tyreWear: 1, brakeWear: 1 };
    const f = conditionFactors(state, cfg);
    expect(f.grip).toBeCloseTo(cfg.tyres.bareGrip);
    expect(f.brakeForce).toBeCloseTo(cfg.brakes.wornForce);
    const worn = specWithCondition(van, f);
    expect(worn.wheels.grip).toBeLessThan(van.wheels.grip);
    expect(worn.performance.brakeForce).toBeLessThan(van.performance.brakeForce);
    expect(conditionFactors({ ...state, tyreWear: 0.01 }, cfg).grip).toBe(1);
  });
});
