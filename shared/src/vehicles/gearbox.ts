// Automatic gearbox: engine rpm and load from the vehicle speed and throttle. Drives the engine
// sound (and later fuel use).
import type { DrivingConfig } from './config.schema.ts';
import type { VehicleSpec } from './data.schema.ts';
import { clamp, lerp } from './math.ts';

export interface GearboxState {
  /** 1 = first gear. */
  readonly gear: number;
  readonly rpm: number;
  /** Smoothed throttle, 0 to 1. */
  readonly load: number;
  /** Time left in the current gear change. Unit: seconds. */
  readonly shiftTimer: number;
}

export function initialGearbox(spec: VehicleSpec): GearboxState {
  return { gear: 1, rpm: spec.gearbox.idleRpm, load: 0, shiftTimer: 0 };
}

export interface GearboxInput {
  /** Signed: negative when reversing. Unit: km/h. */
  readonly speedKmh: number;
  /** Pedal that pushes the engine (the brake pedal while reversing), 0 to 1. */
  readonly throttle: number;
}

export function stepGearbox(
  state: GearboxState,
  input: GearboxInput,
  dt: number,
  spec: VehicleSpec,
  cfg: DrivingConfig['gearbox'],
): GearboxState {
  const tops = spec.gearbox.gearTopSpeedsKmh;
  const { idleRpm, redlineRpm } = spec.gearbox;
  const speed = Math.abs(input.speedKmh);
  let { gear, shiftTimer } = state;
  if (input.speedKmh < 0 || speed < cfg.movingSpeedKmh) {
    gear = 1;
  } else {
    while (gear < tops.length && speed > (tops[gear - 1] ?? Infinity)) {
      gear++;
      shiftTimer = cfg.shiftSeconds;
    }
    while (gear > 1 && speed < (tops[gear - 2] ?? 0) * cfg.downshiftFactor) gear--;
  }
  const low = gear === 1 ? 0 : (tops[gear - 2] ?? 0) * cfg.gearOverlap;
  const high = tops[gear - 1] ?? low + 1;
  let target = lerp(
    idleRpm + cfg.idleOffsetRpm,
    redlineRpm,
    clamp((speed - low) / (high - low), 0, 1),
  );
  let throttle = input.throttle;
  if (speed < cfg.standstillSpeedKmh) target = idleRpm + throttle * cfg.standstillRevRpm;
  if (shiftTimer > 0) {
    shiftTimer = Math.max(0, shiftTimer - dt);
    target *= cfg.shiftRpmFactor;
    throttle *= cfg.shiftThrottleFactor;
  }
  const rate = target > state.rpm ? cfg.rpmRiseRate : cfg.rpmFallRate;
  return {
    gear,
    shiftTimer,
    rpm: lerp(state.rpm, target, clamp(dt * rate, 0, 1)),
    load: lerp(state.load, throttle, clamp(dt * cfg.loadRate, 0, 1)),
  };
}
