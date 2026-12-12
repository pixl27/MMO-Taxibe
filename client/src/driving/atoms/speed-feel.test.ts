import { describe, expect, it } from 'vitest';
import type { DrivingConfig } from '@taxibe/shared';
import drivingJson from '../../../../shared/config/client/driving.json' with { type: 'json' };
import { ease, shakeAt, speedAmount } from './speed-feel.ts';

const cfg = (drivingJson as DrivingConfig).camera.speedFeel;

describe('speed feel of the camera', () => {
  it('starts above the start speed, grows with speed, and stops growing', () => {
    expect(speedAmount(0, cfg)).toBe(0);
    expect(speedAmount(cfg.startKmh, cfg)).toBe(0);
    expect(speedAmount(150, cfg)).toBeGreaterThan(speedAmount(90, cfg));
    expect(speedAmount(-90, cfg)).toBe(speedAmount(90, cfg));
    expect(speedAmount(cfg.fullKmh * 2, cfg)).toBe(1);
  });

  it('eases the same at any frame rate, and never past the target', () => {
    let slow = 0;
    let fast = 0;
    for (let i = 0; i < 30; i++) slow = ease(slow, 1, 3, 1 / 30);
    for (let i = 0; i < 60; i++) fast = ease(fast, 1, 3, 1 / 60);
    expect(slow).toBeCloseTo(fast);
    expect(ease(0, 1, 3, 100)).toBeLessThanOrEqual(1);
  });

  it('shakes a little at full speed, not at all when slow', () => {
    expect(Math.abs(shakeAt(1.3, 0, cfg).pitch)).toBe(0);
    for (let t = 0; t < 2; t += 0.01) {
      const { pitch, roll } = shakeAt(t, 1, cfg);
      expect(Math.max(Math.abs(pitch), Math.abs(roll))).toBeLessThanOrEqual(cfg.shakeRadians);
    }
  });
});
