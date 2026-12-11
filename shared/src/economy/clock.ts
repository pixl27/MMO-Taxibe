// The game clock (M9, design notes 1.5): one game day per (serviceMinutes + nightMinutes) of real
// time, the same for everyone in a world. Service runs from serviceStartHour to nightStartHour
// game time, night from nightStartHour to the next serviceStartHour. Pure: the server keeps the
// world's elapsed time, clients compute the same clock from it.
import type { TimeConfig } from './config.schema.ts';

export type DayPhase = 'service' | 'night';

export interface ClockReading {
  /** Day number, from 1. */
  readonly day: number;
  readonly phase: DayPhase;
  /** Game time of day. */
  readonly hour: number;
  readonly minute: number;
  /** Real time until the phase ends. Unit: seconds. */
  readonly phaseSecondsLeft: number;
}

const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;

/** Real length of one game day. Unit: seconds. */
export function daySeconds(config: TimeConfig): number {
  return (config.serviceMinutes + config.nightMinutes) * SECONDS_PER_MINUTE;
}

/** The clock `worldSeconds` real seconds after the world's day 1 started (at service start). */
export function readClock(worldSeconds: number, config: TimeConfig): ClockReading {
  const elapsed = Math.max(0, worldSeconds);
  const length = daySeconds(config);
  const day = Math.floor(elapsed / length) + 1;
  const intoDay = elapsed - (day - 1) * length;
  const serviceSeconds = config.serviceMinutes * SECONDS_PER_MINUTE;
  const serviceHours = config.nightStartHour - config.serviceStartHour;
  const nightHours = HOURS_PER_DAY - serviceHours;

  const inService = intoDay < serviceSeconds;
  const phaseElapsed = inService ? intoDay : intoDay - serviceSeconds;
  const phaseLength = inService ? serviceSeconds : config.nightMinutes * SECONDS_PER_MINUTE;
  const startHour = inService ? config.serviceStartHour : config.nightStartHour;
  const gameHours =
    startHour + (phaseElapsed / phaseLength) * (inService ? serviceHours : nightHours);
  const minutesOfDay =
    Math.floor(gameHours * MINUTES_PER_HOUR) % (HOURS_PER_DAY * MINUTES_PER_HOUR);
  return {
    day,
    phase: inService ? 'service' : 'night',
    hour: Math.floor(minutesOfDay / MINUTES_PER_HOUR),
    minute: minutesOfDay % MINUTES_PER_HOUR,
    phaseSecondsLeft: phaseLength - phaseElapsed,
  };
}
