import { describe, expect, it } from 'vitest';
import { RECEVEUR_MESSAGES, type ReceveurConfig, type VehicleInterior } from '@taxibe/shared';
import receveurJson from '../../../../shared/config/client/receveur.json' with { type: 'json' };
import vanJson from './fixtures/van-interior.json' with { type: 'json' };
import { createFakeBus } from './fake-bus.ts';

// A fixed van interior, so the test doesn't change when the real van is edited

const interior = vanJson as VehicleInterior;
const receveur = receveurJson as ReceveurConfig;
const setup = () =>
  createFakeBus({
    busId: 'bus',
    vehicleId: 'van',
    sessionId: 'me',
    interior,
    receveur,
    bodyY: 0.1,
  });
const collect = (passengerId: string) => ({ passengerId });

describe('receveur sandbox fake bus', () => {
  it('boards riders on free places, seats first, up to the capacity', () => {
    const bus = setup();
    expect(bus.board(2)).toBe(2);
    expect([...bus.state.passengers.values()].map((r) => r.place)).toEqual([0, 1]);
    expect(bus.board(Number.POSITIVE_INFINITY)).toBe(interior.spots.length - 2);
    expect(bus.board(1)).toBe(0);
  });

  it('starts the receveur at the interior start and keeps their pose on the floor', () => {
    const bus = setup();
    const me = bus.state.receveurs.get('bus')!;
    expect([me.x, me.z]).toEqual(interior.receveurStart.position);
    bus.receive(RECEVEUR_MESSAGES.pose, { x: 5, z: 0, yaw: 0, pitch: 0 });
    expect(me.x).toBeLessThanOrEqual(-0.4 + 1e-9);
  });

  it('collects within reach in first person, and refuses with the reason otherwise', () => {
    const bus = setup();
    bus.board(1);
    const [id] = [...bus.state.passengers.keys()];
    // Place 0 (the first seat) is within reach of the start in this van
    expect(bus.receive(RECEVEUR_MESSAGES.collectFare, collect(id!))).toBeUndefined();
    expect(bus.state.passengers.get(id!)!.paid).toBe(true);
    expect(bus.receive(RECEVEUR_MESSAGES.collectFare, collect(id!))).toEqual({
      type: RECEVEUR_MESSAGES.collectRefused,
      payload: { passengerId: id, reason: 'alreadyPaid' },
    });
    bus.unpay();
    bus.receive(RECEVEUR_MESSAGES.view, { firstPerson: false });
    expect(bus.receive(RECEVEUR_MESSAGES.collectFare, collect(id!))).toMatchObject({
      payload: { reason: 'notFirstPerson' },
    });
    bus.receive(RECEVEUR_MESSAGES.view, { firstPerson: true });
    bus.receive(RECEVEUR_MESSAGES.pose, { x: -0.62, z: -2.6, yaw: 0, pitch: 0 });
    expect(bus.receive(RECEVEUR_MESSAGES.collectFare, collect(id!))).toMatchObject({
      payload: { reason: 'outOfReach' },
    });
    expect(bus.receive(RECEVEUR_MESSAGES.collectFare, collect('nobody'))).toMatchObject({
      payload: { reason: 'otherBus' },
    });
  });

  it('drives the bus on a circle, facing along it', () => {
    const bus = setup();
    bus.step(1, 0, 25);
    expect(bus.players()[0]!.x).toBe(0);
    bus.step(Math.PI / 2, 25, 25);
    const [driver, me] = bus.players();
    // A quarter turn: from the start, 25 m to the left (+X) and 25 m back
    expect(driver!.x).toBeCloseTo(25);
    expect(driver!.z).toBeCloseTo(-25);
    expect(driver!.heading).toBeCloseTo(Math.PI);
    expect(me).toMatchObject({ x: driver!.x, z: driver!.z, ridesWith: 'bus', hasVehicle: false });
  });

  it('steps out at the door of the parked bus, back in, and aboard again when left behind', () => {
    const bus = setup();
    const me = bus.state.receveurs.get('bus')!;
    const door = () => bus.receive(RECEVEUR_MESSAGES.door, {});
    // Moving: refused; parked at the start (next to the side door): out, in the world
    bus.step(0.1, 8, 20);
    expect(door()).toMatchObject({ payload: { reason: 'busMoving' } });
    bus.step(0.1, 0, 20);
    expect(door()).toBeUndefined();
    expect(me.outside).toBe(true);
    expect(bus.receive(RECEVEUR_MESSAGES.collectFare, collect('x'))).toMatchObject({
      payload: { reason: 'outside' },
    });
    // Back in at the door
    expect(door()).toBeUndefined();
    expect(me.outside).toBe(false);
    // Out again, then the bus drives off: back aboard after leftBehindSeconds
    door();
    bus.step(receveur.door.leftBehindSeconds / 2, 8, 20);
    expect(me.outside).toBe(true);
    bus.step(receveur.door.leftBehindSeconds / 2 + 0.01, 8, 20);
    expect(me.outside).toBe(false);
  });
});
