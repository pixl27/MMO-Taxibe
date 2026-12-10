// Fixed-timestep game loop: the simulation always advances in equal steps (same results on
// fast and slow phones), while rendering runs once per browser frame.
import { MS_PER_SECOND } from '@taxibe/shared';

export interface FixedStepLoopOptions {
  stepSeconds: number;
  /** Gaps longer than this are clamped, so a stalled tab doesn't simulate minutes at once. */
  maxFrameSeconds: number;
  onStep(stepSeconds: number): void;
  onFrame(frameSeconds: number, alpha: number): void;
}

export interface FixedStepLoop {
  /** Advances by real elapsed time; runs as many steps as fit, then one frame. Returns steps run. */
  advance(frameSeconds: number): number;
}

/**
 * Floating-point tolerance (not a tunable value): 0.1 + 0.1 + 0.1 is slightly less than 0.3 in
 * binary floating point, which would otherwise drop a step now and then.
 */
const FLOAT_TOLERANCE_SECONDS = 1e-9;

export function createFixedStepLoop(options: FixedStepLoopOptions): FixedStepLoop {
  const { stepSeconds, maxFrameSeconds, onStep, onFrame } = options;
  if (!(stepSeconds > 0)) throw new RangeError('stepSeconds must be positive');
  let accumulator = 0;
  return {
    advance(frameSeconds) {
      const elapsed = Math.min(Math.max(frameSeconds, 0), maxFrameSeconds);
      accumulator += elapsed;
      let steps = 0;
      while (accumulator >= stepSeconds - FLOAT_TOLERANCE_SECONDS) {
        onStep(stepSeconds);
        accumulator = Math.max(accumulator - stepSeconds, 0);
        steps++;
      }
      onFrame(elapsed, accumulator / stepSeconds);
      return steps;
    },
  };
}

export interface FrameScheduler {
  request(callback: (timeMs: number) => void): number;
  cancel(handle: number): void;
}

const browserScheduler: FrameScheduler = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
};

/** Drives a loop with the browser's animation frames. Returns a function that stops it. */
export function runLoop(loop: FixedStepLoop, scheduler = browserScheduler): () => void {
  let last: number | undefined;
  let handle = 0;
  let running = true;
  const tick = (timeMs: number): void => {
    if (!running) return;
    if (last !== undefined) loop.advance((timeMs - last) / MS_PER_SECOND);
    last = timeMs;
    handle = scheduler.request(tick);
  };
  handle = scheduler.request(tick);
  return () => {
    running = false;
    scheduler.cancel(handle);
  };
}
