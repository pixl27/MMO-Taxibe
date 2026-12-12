// Atom: what speed does to the camera, as numbers: a wider view, a tighter follow and a light
// shake. Small on purpose. It follows the real speed, so a faster bus shows more of it.
import type { DrivingConfig } from '@taxibe/shared';

type SpeedFeelConfig = DrivingConfig['camera']['speedFeel'];

/** 0 (slow) to 1 (full effect). */
export function speedAmount(speedKmh: number, cfg: SpeedFeelConfig): number {
  const { startKmh, fullKmh } = cfg;
  return Math.min(1, Math.max(0, (Math.abs(speedKmh) - startKmh) / (fullKmh - startKmh)));
}

/** Moves toward the target, the same at any frame rate. */
export function ease(from: number, to: number, rate: number, dt: number): number {
  return to + (from - to) * Math.exp(-rate * dt);
}

/** Camera tilt of the shake: two waves that don't line up, so it doesn't look like a loop. */
export function shakeAt(
  seconds: number,
  amount: number,
  cfg: SpeedFeelConfig,
): { readonly pitch: number; readonly roll: number } {
  const phase = seconds * cfg.shakeHz * Math.PI * 2;
  // Squared: none at town speed, felt only when going really fast
  const size = cfg.shakeRadians * amount * amount;
  return { pitch: Math.sin(phase) * size, roll: Math.sin(phase * 0.73 + 1) * size };
}
