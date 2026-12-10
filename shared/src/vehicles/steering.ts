// Steering rules: less wheel lock the faster the vehicle goes; the wheel turns in at one speed
// and returns to centre (or crosses over) at a faster one.
import type { VehicleSpec } from './data.schema.ts';
import { clamp, lerp, moveToward } from './math.ts';

/** Largest wheel angle at this speed. Unit: radians. */
export function steerLock(speedKmh: number, spec: VehicleSpec): number {
  const t = clamp(Math.abs(speedKmh) / spec.performance.maxSpeedKmh, 0, 1);
  return lerp(spec.steering.maxSteer, spec.steering.highSpeedSteer, Math.sqrt(t));
}

/**
 * Next wheel angle. `input` is -1 (right) to 1 (left); positive angles turn left.
 * Unit: radians.
 */
export function nextSteer(
  current: number,
  input: number,
  speedKmh: number,
  dt: number,
  spec: VehicleSpec,
): number {
  const target = clamp(input, -1, 1) * steerLock(speedKmh, spec);
  // Crossing over counts as returning, but not when starting from the centre
  const crossing = current !== 0 && Math.sign(target) !== Math.sign(current);
  const returning = Math.abs(target) < Math.abs(current) || crossing;
  const rate = returning ? spec.steering.steerReturnSpeed : spec.steering.steerSpeed;
  return moveToward(current, target, rate * dt);
}
