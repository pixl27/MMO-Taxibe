import { describe, expect, it } from 'vitest';
import { parseCrewChoice } from './messages.ts';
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

  it('accepts a driver without a bus, and another role with one', () => {
    expect(parseCrewChoice({ role: 'driver' })).toEqual({ role: 'driver' });
    expect(parseCrewChoice({ role: 'receveur', busId: 'b1' })).toEqual({
      role: 'receveur',
      busId: 'b1',
    });
  });

  it('refuses another role without a bus, a driver naming one, and junk', () => {
    expect(parseCrewChoice({ role: 'receveur' })).toBeUndefined();
    expect(parseCrewChoice({ role: 'driver', busId: 'b1' })).toBeUndefined();
    expect(parseCrewChoice({ role: 'Boss!' })).toBeUndefined();
    expect(parseCrewChoice('driver')).toBeUndefined();
    expect(parseCrewChoice({ role: 'receveur', busId: 'x'.repeat(65) })).toBeUndefined();
  });
});
