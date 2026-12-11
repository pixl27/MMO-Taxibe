// Announces day phases (M9): each check emits every phase reached since the last one, in order,
// so a clock that jumps (sandbox fast-forward, a stalled process) still settles each night it
// passed. Pure apart from the callback.
import type { ClockReading, DayPhase } from '@taxibe/shared';

export interface PhaseAnnouncer {
  /** Announces the phases reached by `reading` that weren't announced yet. */
  check(reading: ClockReading): void;
}

/** Phases since day 1 began: service of day 1 is 0, its night 1, service of day 2 is 2... */
function phaseIndex(reading: ClockReading): number {
  return (reading.day - 1) * 2 + (reading.phase === 'night' ? 1 : 0);
}

export function createPhaseAnnouncer(
  announce: (day: number, phase: DayPhase) => void,
): PhaseAnnouncer {
  let announced = -1;
  return {
    check(reading) {
      const target = phaseIndex(reading);
      while (announced < target) {
        announced++;
        announce(Math.floor(announced / 2) + 1, announced % 2 === 0 ? 'service' : 'night');
      }
    },
  };
}
