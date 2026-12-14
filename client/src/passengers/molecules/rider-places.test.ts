import { describe, expect, it } from 'vitest';
import { PHASE_CODES, type PassengerState, type VehicleInterior } from '@taxibe/shared';
import { placeRiders, type RiderPlace, type RiderPlaceSources } from './rider-places.ts';

const interior = {
  spots: [
    { kind: 'stand', position: [0, 0.6, -1], yaw: 1 },
    { kind: 'seat', position: [0.5, 0.9, 1], yaw: 0 },
  ],
} as unknown as VehicleInterior;
const pose = { x: 10, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 };
const rider = (busId: string, place: number, phase = PHASE_CODES.riding) =>
  ({ phase, busId, place, paid: place === 1 }) as unknown as PassengerState;

function sources(passengers: Record<string, PassengerState>): RiderPlaceSources {
  return {
    passengers: {
      forEach: (callback) => Object.entries(passengers).forEach(([id, p]) => callback(p, id)),
    },
    vehicleOf: (busId) => (busId === 'gone' ? undefined : 'van'),
    poseOf: (busId) => (busId === 'far' ? undefined : pose),
    interiorOf: (vehicleId) => (vehicleId === 'van' ? interior : undefined),
    groundOf: () => -0.1,
  };
}

describe('rider places', () => {
  it('puts riders on their spot in fill order (seats first), in every drawn bus', () => {
    const out: RiderPlace[] = [];
    const count = placeRiders(sources({ a: rider('bus-1', 0), b: rider('bus-2', 1) }), out);
    expect(count).toBe(2);
    // Place 0 is the seat (seats fill first), place 1 the standing spot
    expect(out[0]).toMatchObject({ passengerId: 'a', busId: 'bus-1', seated: true, x: 0.5, z: 1 });
    expect(out[0]!.y).toBeCloseTo(0.8);
    expect(out[1]).toMatchObject({ passengerId: 'b', busId: 'bus-2', seated: false, yaw: 1 });
    expect(out[1]!.paid).toBe(true);
  });

  it('skips waiting people, buses not drawn or gone, and places past the capacity', () => {
    const out: RiderPlace[] = [];
    const count = placeRiders(
      sources({
        waiting: rider('bus-1', 0, PHASE_CODES.waiting),
        far: rider('far', 0),
        gone: rider('gone', 0),
        extra: rider('bus-1', 2),
        ok: rider('bus-1', 0),
      }),
      out,
    );
    expect(count).toBe(1);
    expect(out[0]!.passengerId).toBe('ok');
  });

  it('reuses the place objects between frames', () => {
    const out: RiderPlace[] = [];
    placeRiders(sources({ a: rider('bus-1', 0) }), out);
    const first = out[0];
    placeRiders(sources({ b: rider('bus-1', 0) }), out);
    expect(out[0]).toBe(first);
    expect(out[0]!.passengerId).toBe('b');
  });
});
