import { describe, expect, it } from 'vitest';
import { parseCrewChoice, parseTakeSeat } from './messages.ts';
import { forwardSpeed, pullOverCommand } from './pull-over.ts';
import { DRIVER, DRIVER_ROLE, isRoleId } from './roles.ts';

describe('crew roles and choices', () => {
  it('knows the driver, and accepts other role ids registered by their modules', () => {
    expect(DRIVER).toEqual({ id: 'driver', nameKey: 'crew.roles.driver', collectsFares: false });
    expect(isRoleId('receveur')).toBe(true);
    expect(isRoleId('Driver')).toBe(false);
    expect(isRoleId('')).toBe(false);
  });

  it('makes a player without a choice a driver (drivers-only game)', () => {
    expect(parseCrewChoice(undefined)).toEqual({ role: DRIVER_ROLE });
  });

  it('reads a role, and refuses junk', () => {
    expect(parseCrewChoice({ role: 'driver' })).toEqual({ role: 'driver' });
    expect(parseCrewChoice({ role: 'receveur' })).toEqual({ role: 'receveur' });
    expect(parseCrewChoice({ role: 'Boss!' })).toBeUndefined();
    expect(parseCrewChoice('driver')).toBeUndefined();
  });

  it('reads a seat choice, and refuses junk', () => {
    expect(parseTakeSeat({ busId: 'b1' })).toEqual({ busId: 'b1' });
    expect(parseTakeSeat({ busId: '' })).toBeUndefined();
    expect(parseTakeSeat({ busId: 'x'.repeat(65) })).toBeUndefined();
    expect(parseTakeSeat(null)).toBeUndefined();
  });
});

describe('stopping the bus of a dropped driver', () => {
  const still = { qx: 0, qy: 0, qz: 0, qw: 1, vx: 0, vz: 0 };
  // Turned a quarter left (yaw +90°): its forward axis is world +X
  const turned = { ...still, qy: Math.SQRT1_2, qw: Math.SQRT1_2 };

  it('reads the speed along the forward axis', () => {
    expect(forwardSpeed({ ...still, vz: 8 })).toBeCloseTo(8);
    expect(forwardSpeed({ ...still, vz: -3 })).toBeCloseTo(-3);
    expect(forwardSpeed({ ...turned, vx: 5 })).toBeCloseTo(5);
    expect(forwardSpeed({ ...turned, vz: 5 })).toBeCloseTo(0);
  });

  it('brakes while moving forward, then holds with the handbrake (never reverses)', () => {
    expect(pullOverCommand({ ...still, vz: 10 }, 0.5)).toMatchObject({
      throttle: -1,
      handbrake: false,
    });
    expect(pullOverCommand({ ...still, vz: 0.2 }, 0.5)).toMatchObject({
      throttle: 0,
      handbrake: true,
    });
    expect(pullOverCommand(still, 0.5)).toMatchObject({ throttle: 0, handbrake: true });
    // Rolling backwards: the brake pedal would speed it up in reverse
    expect(pullOverCommand({ ...still, vz: -4 }, 0.5)).toMatchObject({
      throttle: 0,
      handbrake: true,
    });
  });
});
