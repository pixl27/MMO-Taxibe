import { connectionStatusChanged, createEventBus, PHASE_CODES, roomJoined } from '@taxibe/shared';
import { describe, expect, it } from 'vitest';
import { passengersRendered, type BusLoad, type WaitingPassengerView } from '../events.ts';
import { createSyncedPassengers } from './synced-passengers.ts';

function passenger(fields: Partial<Record<string, unknown>>) {
  return {
    variantId: '0-mena',
    x: 0,
    z: 0,
    phase: PHASE_CODES.waiting,
    busId: '',
    paid: false,
    stopRequested: false,
    ...fields,
  };
}

describe('synced passengers', () => {
  function setup() {
    const events = createEventBus();
    const synced = createSyncedPassengers(events);
    const frames: { waiting: WaitingPassengerView[]; buses: Map<string, BusLoad> }[] = [];
    events.on(passengersRendered, ({ waiting, buses }) =>
      frames.push({
        waiting: waiting.map((w) => ({ ...w })),
        buses: new Map([...buses].map(([id, load]) => [id, { ...load }])),
      }),
    );
    return { module: { frame: () => synced.frame() }, events, frames };
  }

  it('reports nothing until a room is joined', () => {
    const t = setup();
    t.module.frame();
    expect(t.frames).toEqual([]);
  });

  it('reports waiting passengers and each bus load, every frame, from the synced state', () => {
    const t = setup();
    const passengers = new Map([
      ['p1', passenger({ x: 3, z: 4 })],
      ['p2', passenger({ phase: PHASE_CODES.riding, busId: 'me', paid: true })],
      ['p3', passenger({ phase: PHASE_CODES.riding, busId: 'me', stopRequested: true })],
    ]);
    t.events.emit(roomJoined, { sessionId: 'me', state: { passengers } });
    t.module.frame();
    expect(t.frames[0]).toEqual({
      waiting: [{ id: 'p1', variantId: '0-mena', x: 3, z: 4 }],
      buses: new Map([['me', { riders: 2, unpaid: 1, stopRequested: true }]]),
    });

    // The state changes in place (as Colyseus does): the next frame follows
    passengers.delete('p1');
    passengers.delete('p2');
    passengers.delete('p3');
    t.module.frame();
    expect(t.frames[1]).toEqual({ waiting: [], buses: new Map() });
  });

  it('stops reporting once offline', () => {
    const t = setup();
    t.events.emit(roomJoined, { sessionId: 'me', state: { passengers: new Map() } });
    t.events.emit(connectionStatusChanged, { status: 'offline' });
    t.module.frame();
    expect(t.frames).toEqual([]);
  });
});
