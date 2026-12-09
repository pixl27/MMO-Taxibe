// Pedals to engine force and brake: the gas pedal brakes while rolling backwards, the brake pedal
// reverses once stopped, full power until near top speed, engine braking with no pedal.
import type { DrivingConfig } from './config.schema.ts';
import type { VehicleSpec } from './data.schema.ts';
import { clamp } from './math.ts';

export interface Pedals {
  /** 0 to 1. */
  readonly throttle: number;
  /** 0 to 1. */
  readonly brake: number;
}

export interface PowertrainOutput {
  /** Per driven wheel. Unit: newtons; negative drives backwards. */
  readonly engineForce: number;
  /** Per wheel (physics engine units). */
  readonly brake: number;
}

export function powertrain(
  speedKmh: number,
  pedals: Pedals,
  spec: VehicleSpec,
  controls: DrivingConfig['controls'],
): PowertrainOutput {
  const { maxSpeedKmh, reverseSpeedKmh, engineForce, brakeForce } = spec.performance;
  let force = 0;
  let brake = 0;
  if (pedals.throttle > 0) {
    if (speedKmh < -controls.reverseSwitchSpeedKmh) {
      brake = brakeForce * pedals.throttle;
    } else {
      const power = clamp(
        (maxSpeedKmh - speedKmh) / (maxSpeedKmh * controls.powerFadeFraction),
        0,
        1,
      );
      force = engineForce * pedals.throttle * power;
    }
  } else if (pedals.brake > 0) {
    if (speedKmh > controls.brakeStopSpeedKmh) brake = brakeForce * pedals.brake;
    else if (speedKmh > -reverseSpeedKmh) {
      force = -engineForce * controls.reverseEngineFactor * pedals.brake;
    }
  } else {
    brake = controls.engineBrake;
  }
  if (speedKmh > maxSpeedKmh) brake = Math.max(brake, controls.overspeedBrake);
  return { engineForce: force, brake };
}
