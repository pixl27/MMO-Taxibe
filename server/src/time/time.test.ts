import { readClock, type DayPhase, type TimeConfig } from '@taxibe/shared';
import { describe, expect, it } from 'vitest';
import { createPhaseAnnouncer } from './phase-announcer.ts';
import { createWorldClock } from './world-clock.ts';

const time: TimeConfig = {
  serviceMinutes: 50,
  nightMinutes: 10,
  serviceStartHour: 5,
  nightStartHour: 21,
};
const MINUTE = 60;

describe('world clock', () => {
  it('counts real seconds from when it was created', () => {
    let now = 1_000_000;
    const clock = createWorldClock(time, () => now);
    now += 90_500;
    expect(clock.seconds()).toBe(90.5);
    expect(clock.read()).toMatchObject({ day: 1, phase: 'service' });
  });
});

describe('phase announcer', () => {
  function setup() {
    const heard: string[] = [];
    const announcer = createPhaseAnnouncer((day: number, phase: DayPhase) =>
      heard.push(`${day}:${phase}`),
    );
    return { heard, check: (seconds: number) => announcer.check(readClock(seconds, time)) };
  }

  it('announces each phase once, when it starts', () => {
    const { heard, check } = setup();
    check(0);
    check(10 * MINUTE);
    expect(heard).toEqual(['1:service']);
    check(50 * MINUTE);
    check(55 * MINUTE);
    check(60 * MINUTE);
    expect(heard).toEqual(['1:service', '1:night', '2:service']);
  });

  it('announces every phase a jump passed, in order, so no night is skipped', () => {
    const { heard, check } = setup();
    check(0);
    check(2 * 60 * MINUTE + 51 * MINUTE); // day 3, night
    expect(heard).toEqual(['1:service', '1:night', '2:service', '2:night', '3:service', '3:night']);
  });
});
