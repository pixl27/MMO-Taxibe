import { PHASE_CODES, roomJoined, connectionStatusChanged } from '@taxibe/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  defineClientModule,
  startClient,
  type ClientContext,
  type RunningClient,
} from '../core/index.ts';
import { passengersRendered, type BusLoad, type WaitingPassengerView } from './events.ts';
import { createPassengersModule } from './module.ts';

// The app shell only touches document.documentElement.lang; a stub is enough in Node.
vi.stubGlobal('document', { documentElement: { lang: '' } });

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

describe('passengers client module', () => {
  let client: RunningClient | undefined;
  afterEach(() => client?.stop());

  async function setup() {
    const module = createPassengersModule();
    let probe: ClientContext | undefined;
    // Stands in for networking (the real one needs a server)
    const networking = defineClientModule({ id: 'networking' });
    const probeModule = defineClientModule({ id: 'probe', init: (ctx) => void (probe = ctx) });
    client = await startClient({
      root: {} as HTMLElement,
      modules: [networking, module, probeModule],
      logLevel: 'error',
      runLoop: false,
    });
    const frames: { waiting: WaitingPassengerView[]; buses: Map<string, BusLoad> }[] = [];
    probe!.events.on(passengersRendered, ({ waiting, buses }) =>
      frames.push({
        waiting: waiting.map((w) => ({ ...w })),
        buses: new Map([...buses].map(([id, load]) => [id, { ...load }])),
      }),
    );
    return { module, events: probe!.events, frames };
  }

  it('reports nothing until a room is joined', async () => {
    const t = await setup();
    t.module.frame?.(0, 0);
    expect(t.frames).toEqual([]);
  });

  it('reports waiting passengers and each bus load, every frame, from the synced state', async () => {
    const t = await setup();
    const passengers = new Map([
      ['p1', passenger({ x: 3, z: 4 })],
      ['p2', passenger({ phase: PHASE_CODES.riding, busId: 'me', paid: true })],
      ['p3', passenger({ phase: PHASE_CODES.riding, busId: 'me', stopRequested: true })],
    ]);
    t.events.emit(roomJoined, { sessionId: 'me', state: { passengers } });
    t.module.frame?.(0, 0);
    expect(t.frames[0]).toEqual({
      waiting: [{ id: 'p1', variantId: '0-mena', x: 3, z: 4 }],
      buses: new Map([['me', { riders: 2, unpaid: 1, stopRequested: true }]]),
    });

    // The state changes in place (as Colyseus does): the next frame follows
    passengers.delete('p1');
    passengers.delete('p2');
    passengers.delete('p3');
    t.module.frame?.(0, 0);
    expect(t.frames[1]).toEqual({ waiting: [], buses: new Map() });
  });

  it('stops reporting once offline', async () => {
    const t = await setup();
    t.events.emit(roomJoined, { sessionId: 'me', state: { passengers: new Map() } });
    t.events.emit(connectionStatusChanged, { status: 'offline' });
    t.module.frame?.(0, 0);
    expect(t.frames).toEqual([]);
  });
});
