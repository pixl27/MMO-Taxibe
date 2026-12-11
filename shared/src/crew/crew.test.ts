import { describe, expect, it } from 'vitest';
import { parseCrewChoice, parseTakeSeat } from './messages.ts';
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
