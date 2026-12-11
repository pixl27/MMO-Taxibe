// The world clock (M9): real seconds since day 1 started, read from an injectable time source so
// tests and sandboxes can fast-forward. One clock per server process: every room shares it.
import { MS_PER_SECOND, readClock, type ClockReading, type TimeConfig } from '@taxibe/shared';

export interface WorldClock {
  /** Real seconds since day 1 started (at service start). */
  seconds(): number;
  read(): ClockReading;
}

export function createWorldClock(config: TimeConfig, now: () => number): WorldClock {
  const startedAt = now();
  const seconds = (): number => (now() - startedAt) / MS_PER_SECOND;
  return { seconds, read: () => readClock(seconds(), config) };
}
