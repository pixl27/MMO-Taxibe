// How hard the tyres squeal, 0 to 1: sideways sliding, handbrake turns and hard braking.
// Dirt doesn't squeal much: it crunches.
import type { DrivingConfig } from './config.schema.ts';
import { clamp } from './math.ts';

export interface SkidInput {
  /** Signed: negative when reversing. Unit: km/h. */
  readonly speedKmh: number;
  /** Sideways speed. Unit: m/s. */
  readonly lateralSpeed: number;
  readonly handbrake: boolean;
  /** Brake pedal, 0 to 1. */
  readonly brake: number;
  readonly grounded: boolean;
  readonly offroad: boolean;
}

export function skidAmount(s: SkidInput, cfg: DrivingConfig['skid']): number {
  const speed = Math.abs(s.speedKmh);
  if (!s.grounded || speed < cfg.minSpeedKmh) return 0;
  let skid = clamp((Math.abs(s.lateralSpeed) - cfg.lateralStartSpeed) / cfg.lateralRange, 0, 1);
  if (s.handbrake && speed > cfg.handbrakeMinSpeedKmh) {
    skid = Math.max(skid, clamp(speed / cfg.handbrakeFullSpeedKmh, cfg.handbrakeMinAmount, 1));
  }
  if (s.brake > cfg.brakeInputThreshold && s.speedKmh > cfg.brakeStartSpeedKmh) {
    skid = Math.max(
      skid,
      clamp((s.speedKmh - cfg.brakeStartSpeedKmh) / cfg.brakeRangeKmh, 0, cfg.brakeMaxAmount),
    );
  }
  return s.offroad ? skid * cfg.offroadFactor : skid;
}
