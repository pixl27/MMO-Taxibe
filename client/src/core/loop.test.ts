import { describe, expect, it, vi } from 'vitest';
import { createFixedStepLoop, runLoop, type FrameScheduler } from './loop.ts';

const STEP = 0.1;

describe('fixed-step loop', () => {
  it('runs as many fixed steps as fit, carrying the remainder', () => {
    const onStep = vi.fn();
    const onFrame = vi.fn();
    const loop = createFixedStepLoop({ stepSeconds: STEP, maxFrameSeconds: 1, onStep, onFrame });
    expect(loop.advance(0.25)).toBe(2);
    expect(onFrame).toHaveBeenLastCalledWith(0.25, expect.closeTo(0.5, 5));
    expect(loop.advance(0.05)).toBe(1); // 0.05 left over + 0.05
    expect(onStep).toHaveBeenCalledTimes(3);
    expect(onStep).toHaveBeenCalledWith(STEP);
  });

  it('clamps long gaps instead of simulating them', () => {
    const onStep = vi.fn();
    const loop = createFixedStepLoop({
      stepSeconds: STEP,
      maxFrameSeconds: 0.3,
      onStep,
      onFrame: vi.fn(),
    });
    expect(loop.advance(60)).toBe(3);
  });

  it('ignores negative time', () => {
    const loop = createFixedStepLoop({
      stepSeconds: STEP,
      maxFrameSeconds: 1,
      onStep: vi.fn(),
      onFrame: vi.fn(),
    });
    expect(loop.advance(-5)).toBe(0);
  });

  it('rejects a non-positive step', () => {
    expect(() =>
      createFixedStepLoop({
        stepSeconds: 0,
        maxFrameSeconds: 1,
        onStep: vi.fn(),
        onFrame: vi.fn(),
      }),
    ).toThrow(RangeError);
  });
});

describe('runLoop', () => {
  it('feeds elapsed seconds between animation frames, and stops', () => {
    const callbacks: ((t: number) => void)[] = [];
    const scheduler: FrameScheduler = {
      request: (cb) => callbacks.push(cb),
      cancel: vi.fn(),
    };
    const advance = vi.fn();
    const stop = runLoop({ advance }, scheduler);
    callbacks[0]?.(1000);
    callbacks[1]?.(1500);
    expect(advance).toHaveBeenCalledWith(0.5);
    stop();
    expect(scheduler.cancel).toHaveBeenCalled();
    callbacks[2]?.(2000);
    expect(advance).toHaveBeenCalledTimes(1);
  });
});
