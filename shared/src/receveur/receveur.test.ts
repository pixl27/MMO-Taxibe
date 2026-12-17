import { describe, expect, it } from 'vitest';
import { collectRefusal, riderReach } from './collect.ts';
import type { ReceveurConfig } from './config.schema.ts';
import { parseCollectFare, parseReceveurPose, parseReceveurView } from './messages.ts';
import { RECEVEUR } from './role.ts';

const receveur: ReceveurConfig = {
  door: {
    key: 'KeyE',
    reachMeters: 1.2,
    stoppedSpeedMetersPerSecond: 0.5,
    catchSpeedMetersPerSecond: 2.5,
    speedSlackMetersPerSecond: 0.5,
    outsideMeters: 0.6,
    leashMeters: 12,
    leftBehindSeconds: 6,
  },
  walkSpeedMetersPerSecond: 1.6,
  eyeHeight: 1.55,
  reachMeters: 1.6,
  reachSlackMeters: 0.4,
  maxCollectsPerSecond: 4,
  poseSendsPerSecond: 8,
  pitchLimitRadians: 1.3,
  figure: { shirtColor: '#e0a040' },
  outline: {
    thicknessMeters: 0.04,
    collectableColor: '#ffffff',
    refusedColor: '#e04040',
    refusedFlashSeconds: 0.6,
  },
  crosshair: { sizePixels: 6, color: '#ffffff' },
  tap: { maxMovePixels: 12, maxSeconds: 0.35 },
};

describe('receveur role', () => {
  it('collects fares by hand, so its bus stops collecting on boarding', () => {
    expect(RECEVEUR).toEqual({ id: 'receveur', nameKey: 'receveur.role', collectsFares: true });
  });
});

describe('receveur messages', () => {
  it('reads a receveur pose and refuses impossible ones', () => {
    expect(parseReceveurPose({ x: -0.6, z: 0.2, yaw: 1, pitch: -0.3 })).toEqual({
      outside: false,
      x: -0.6,
      z: 0.2,
      yaw: 1,
      pitch: -0.3,
    });
    expect(parseReceveurPose({ x: Number.NaN, z: 0, yaw: 0, pitch: 0 })).toBeUndefined();
    expect(parseReceveurPose({ x: 1e6, z: 0, yaw: 0, pitch: 0 })).toBeUndefined();
    expect(parseReceveurPose({ x: 0, z: 0, yaw: 0, pitch: 3 })).toBeUndefined();
    expect(parseReceveurPose({ x: 0, z: 0 })).toBeUndefined();
    // Outside the bus, positions are in the world: far bigger
    expect(parseReceveurPose({ outside: true, x: 1e5, z: -3, yaw: 0, pitch: 0 })?.x).toBe(1e5);
    expect(parseReceveurPose({ outside: 'yes', x: 0, z: 0, yaw: 0, pitch: 0 })).toBeUndefined();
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
  const ok = { outside: false, firstPerson: true, sameBus: true, alreadyPaid: false, distance: 1 };

  it('allows a first-person receveur within reach of an unpaid rider of their bus', () => {
    expect(collectRefusal(ok, receveur)).toBeUndefined();
  });

  it('says why a collection is refused', () => {
    expect(collectRefusal({ ...ok, outside: true }, receveur)).toBe('outside');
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
  it('measures the reach to a rider on the floor plan, from their place in the bus', () => {
    const interior = {
      spots: [
        { kind: 'stand' as const, position: [0, 0.6, 3] as [number, number, number], yaw: 0 },
        { kind: 'seat' as const, position: [1, 0.9, 0] as [number, number, number], yaw: 0 },
      ],
    };
    // Place 0 is the seat (seats first), place 1 the standing spot
    expect(riderReach(interior, 0, 1, 1)).toBeCloseTo(1);
    expect(riderReach(interior, 1, 0, 0)).toBeCloseTo(3);
    expect(riderReach(interior, 2, 0, 0)).toBe(Infinity);
  });
});
