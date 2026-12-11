import { describe, expect, it } from 'vitest';
import { collectRefusal } from './collect.ts';
import type { ReceveurConfig } from './config.schema.ts';
import { parseCollectFare, parseReceveurPose, parseReceveurView } from './messages.ts';
import { RECEVEUR } from './role.ts';

const receveur: ReceveurConfig = {
  walkSpeedMetersPerSecond: 1.6,
  eyeHeight: 1.55,
  reachMeters: 1.6,
  reachSlackMeters: 0.4,
  maxCollectsPerSecond: 4,
  poseSendsPerSecond: 8,
  pitchLimitRadians: 1.3,
  figure: { heightMeters: 1.65, radiusMeters: 0.22, color: '#e0a040' },
};

describe('receveur role', () => {
  it('collects fares by hand, so its bus stops collecting on boarding', () => {
    expect(RECEVEUR).toEqual({ id: 'receveur', nameKey: 'receveur.role', collectsFares: true });
  });
});

describe('receveur messages', () => {
  it('reads a receveur pose and refuses impossible ones', () => {
    expect(parseReceveurPose({ x: -0.6, z: 0.2, yaw: 1, pitch: -0.3 })).toEqual({
      x: -0.6,
      z: 0.2,
      yaw: 1,
      pitch: -0.3,
    });
    expect(parseReceveurPose({ x: Number.NaN, z: 0, yaw: 0, pitch: 0 })).toBeUndefined();
    expect(parseReceveurPose({ x: 1e6, z: 0, yaw: 0, pitch: 0 })).toBeUndefined();
    expect(parseReceveurPose({ x: 0, z: 0, yaw: 0, pitch: 3 })).toBeUndefined();
    expect(parseReceveurPose({ x: 0, z: 0 })).toBeUndefined();
  });

  it('reads the view switch and a fare collection', () => {
    expect(parseReceveurView({ firstPerson: true })).toEqual({ firstPerson: true });
    expect(parseReceveurView({ firstPerson: 'yes' })).toBeUndefined();
    expect(parseCollectFare({ passengerId: 'p12' })).toEqual({ passengerId: 'p12' });
    expect(parseCollectFare({ passengerId: '' })).toBeUndefined();
    expect(parseCollectFare(null)).toBeUndefined();
  });
});

describe('collecting a fare', () => {
  const ok = { firstPerson: true, sameBus: true, alreadyPaid: false, distance: 1 };

  it('allows a first-person receveur within reach of an unpaid rider of their bus', () => {
    expect(collectRefusal(ok, receveur)).toBeUndefined();
  });

  it('says why a collection is refused', () => {
    expect(collectRefusal({ ...ok, firstPerson: false }, receveur)).toBe('notFirstPerson');
    expect(collectRefusal({ ...ok, sameBus: false }, receveur)).toBe('otherBus');
    expect(collectRefusal({ ...ok, alreadyPaid: true }, receveur)).toBe('alreadyPaid');
    expect(collectRefusal({ ...ok, distance: 1.7 }, receveur)).toBe('outOfReach');
    expect(collectRefusal({ ...ok, distance: Number.NaN }, receveur)).toBe('outOfReach');
  });

  it('gives the server some slack for lag', () => {
    expect(
      collectRefusal({ ...ok, distance: 1.9 }, receveur, receveur.reachSlackMeters),
    ).toBeUndefined();
  });
});
