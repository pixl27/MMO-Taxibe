import {
  connectionStatusChanged,
  connectRequested,
  disconnectRequested,
  JOIN_ERRORS,
  messageFromServer,
  messageToServer,
  moveIntentChanged,
  playersRendered,
  roomJoined,
  type ConnectionStatusPayload,
  type MoverInput,
  type PlayerView,
} from '@taxibe/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  defineClientModule,
  startClient,
  type ClientContext,
  type RunningClient,
} from '../core/index.ts';
import { serverEndpoint } from './endpoint.ts';
import { createNetworkingModule } from './module.ts';
import { joinErrorKey, type Session, type SessionOptions } from './session.ts';

// The app shell only touches document.documentElement.lang; a stub is enough in Node.
vi.stubGlobal('document', { documentElement: { lang: '' } });

describe('serverEndpoint', () => {
  it('uses WSS on HTTPS pages, on the same host and port, under the path', () => {
    expect(serverEndpoint({ protocol: 'https:', hostname: 'taxibe.mg', port: '' }, '/net')).toEqual(
      { hostname: 'taxibe.mg', secure: true, pathname: '/net' },
    );
    expect(
      serverEndpoint({ protocol: 'http:', hostname: 'localhost', port: '5173' }, '/net'),
    ).toEqual({ hostname: 'localhost', secure: false, pathname: '/net', port: 5173 });
  });

  it('uses the build-time server address instead, when there is one', () => {
    const page = { protocol: 'https:', hostname: 'taxibe.onrender.com', port: '' };
    expect(serverEndpoint(page, '/net', 'wss://taxibe-server.onrender.com')).toEqual({
      hostname: 'taxibe-server.onrender.com',
      secure: true,
    });
    expect(serverEndpoint(page, '/net', 'wss://games.example.mg:8443/net/')).toEqual({
      hostname: 'games.example.mg',
      secure: true,
      pathname: '/net',
      port: 8443,
    });
    const local = { protocol: 'http:', hostname: 'localhost', port: '4173' };
    expect(serverEndpoint(local, '/net', 'ws://localhost:2567')).toEqual({
      hostname: 'localhost',
      secure: false,
      port: 2567,
    });
  });

  // Design-notes 1.18: a page on HTTPS never talks to the server unencrypted
  it('refuses an unencrypted server address for an HTTPS page, and other protocols', () => {
    const page = { protocol: 'https:', hostname: 'taxibe.onrender.com', port: '' };
    expect(() => serverEndpoint(page, '/net', 'ws://taxibe-server.onrender.com')).toThrow(/wss/);
    expect(() => serverEndpoint(page, '/net', 'ftp://example.com')).toThrow(/wss/);
  });
});

describe('joinErrorKey', () => {
  it('maps server codes to translation keys, with a fallback', () => {
    expect(joinErrorKey({ code: JOIN_ERRORS.invalidName })).toBe('networking.errors.invalidName');
    expect(joinErrorKey(new Error('network down'))).toBe('networking.errors.joinFailed');
  });
});

describe('networking module', () => {
  let client: RunningClient | undefined;
  afterEach(() => client?.stop());

  async function setup(serverUrl?: string, held?: string) {
    const opened: SessionOptions[] = [];
    // The tab's storage, with a held seat already in it if given
    const stored = new Map<string, string>(held === undefined ? [] : [['taxibe.heldSeat', held]]);
    const seatStorage = {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
      removeItem: (key: string) => void stored.delete(key),
    };
    const roomState = { players: new Map() };
    const intents: MoverInput[] = [];
    let left = 0;
    const players: PlayerView[] = [
      {
        sessionId: 'me',
        name: 'Rabe',
        x: 1,
        y: 0,
        z: 2,
        heading: 0,
        qx: 0,
        qy: 0,
        qz: 0,
        qw: 1,
        connected: true,
        local: true,
        hasVehicle: true,
        ridesWith: '',
      },
    ];
    const sent: { type: string; payload: unknown }[] = [];
    const fakeSession = (options: SessionOptions): Promise<Session> => {
      opened.push(options);
      if (options.resumeToken === 'gone') {
        // The server no longer holds that seat
        options.onStatus({ status: 'offline' });
        return Promise.reject(new Error('seat expired'));
      }
      options.onToken?.(`token${opened.length}`);
      options.onStatus({ status: 'connected', sessionId: 'me' });
      return Promise.resolve({
        sessionId: 'me',
        state: roomState,
        setIntent: (intent) => void intents.push({ ...intent }),
        frame: () => players,
        send: (type, payload) => void sent.push({ type, payload }),
        leave: () => {
          left++;
          return Promise.resolve();
        },
      });
    };
    const module = createNetworkingModule({
      openSession: fakeSession,
      location: { protocol: 'https:', hostname: 'taxibe.mg', port: '' },
      now: () => 0,
      seatStorage,
      ...(serverUrl === undefined ? {} : { serverUrl }),
    });
    let probe: ClientContext | undefined;
    const probeModule = defineClientModule({ id: 'probe', init: (ctx) => void (probe = ctx) });
    client = await startClient({
      root: {} as HTMLElement,
      modules: [module, probeModule],
      logLevel: 'error',
      runLoop: false,
    });
    const events = probe!.events;
    const statuses: ConnectionStatusPayload[] = [];
    const rendered: number[] = [];
    const joined: unknown[] = [];
    events.on(roomJoined, ({ state }) => joined.push(state));
    events.on(connectionStatusChanged, (s) => statuses.push(s));
    events.on(playersRendered, ({ players: list }) => rendered.push(list.length));
    return {
      module,
      events,
      opened,
      intents,
      statuses,
      rendered,
      joined,
      roomState,
      sent,
      stored,
      left: () => left,
    };
  }

  const settle = async (): Promise<void> => {
    for (let i = 0; i < 4; i++) await Promise.resolve();
  };

  it("keeps the seat's token in the tab, and forgets it when leaving on purpose", async () => {
    const t = await setup();
    t.events.emit(connectRequested, { name: 'Koto', crew: { role: 'receveur' } });
    await settle();
    expect(JSON.parse(t.stored.get('taxibe.heldSeat')!)).toEqual({
      token: 'token1',
      name: 'Koto',
      crew: { role: 'receveur' },
    });
    t.events.emit(disconnectRequested, {});
    expect(t.stored.has('taxibe.heldSeat')).toBe(false);
  });

  it('takes back the seat the server still holds after a reload, on the first frame', async () => {
    // Regression: a reopened tab asked for a name again and joined as a brand-new bus
    const t = await setup(undefined, JSON.stringify({ token: 'held', name: 'Rabe' }));
    expect(t.opened).toEqual([]); // not before every module is ready
    t.module.frame?.(0, 0);
    await settle();
    expect(t.opened).toHaveLength(1);
    expect(t.opened[0]).toMatchObject({ resumeToken: 'held', name: 'Rabe' });
    expect(t.joined).toEqual([t.roomState]);
    expect(JSON.parse(t.stored.get('taxibe.heldSeat')!).token).toBe('token1');
    t.module.frame?.(0, 0);
    await settle();
    expect(t.opened).toHaveLength(1); // looked for once only
  });

  it('forgets a held seat the server no longer has, without joining anew', async () => {
    const t = await setup(undefined, JSON.stringify({ token: 'gone', name: 'Rabe' }));
    t.module.frame?.(0, 0);
    await settle();
    expect(t.opened).toHaveLength(1);
    expect(t.statuses.map((s) => s.status)).toEqual(['offline']);
    expect(t.joined).toEqual([]);
    expect(t.stored.has('taxibe.heldSeat')).toBe(false);
  });

  it('connects on request, forwards input and reports players each frame', async () => {
    const t = await setup();
    t.events.emit(moveIntentChanged, { throttle: 1, steer: -1 });
    t.events.emit(connectRequested, { name: 'Rabe' });
    await Promise.resolve();
    await Promise.resolve();
    expect(t.opened[0]?.name).toBe('Rabe');
    expect(t.opened[0]?.endpoint).toMatchObject({ secure: true, pathname: '/net' });
    expect(t.statuses.map((s) => s.status)).toEqual(['connected']);
    expect(t.intents.at(-1)).toEqual({ throttle: 1, steer: -1, handbrake: false, reset: false });
    // Other modules get the room's synced state, to read the fields their server part adds
    expect(t.joined).toEqual([t.roomState]);
    t.module.frame?.(0, 0);
    expect(t.rendered).toEqual([1]);
  });

  it('passes the crew choice on and carries module messages both ways', async () => {
    const t = await setup();
    const received: unknown[] = [];
    t.events.on(messageFromServer, (message) => received.push(message));
    t.events.emit(connectRequested, { name: 'Koto', crew: { role: 'receveur' } });
    await Promise.resolve();
    await Promise.resolve();
    expect(t.opened[0]?.crew).toEqual({ role: 'receveur' });
    t.events.emit(messageToServer, { type: 'crew.takeSeat', payload: { busId: 'b' } });
    expect(t.sent).toEqual([{ type: 'crew.takeSeat', payload: { busId: 'b' } }]);
    t.opened[0]?.onMessage?.('crew.seatRefused', { busId: 'b' });
    expect(received).toEqual([{ type: 'crew.seatRefused', payload: { busId: 'b' } }]);
  });

  it('ignores a second connect request and leaves on request', async () => {
    const t = await setup();
    t.events.emit(connectRequested, { name: 'Rabe' });
    t.events.emit(connectRequested, { name: 'Rabe' });
    await Promise.resolve();
    await Promise.resolve();
    expect(t.opened).toHaveLength(1);
    t.events.emit(disconnectRequested, {});
    expect(t.left()).toBe(1);
    t.module.frame?.(0, 0);
    expect(t.rendered).toEqual([]);
  });

  it('reports a failed connection when the build points at an unencrypted server', async () => {
    const t = await setup('ws://taxibe-server.onrender.com');
    t.events.emit(connectRequested, { name: 'Rabe' });
    await Promise.resolve();
    expect(t.opened).toEqual([]);
    expect(t.statuses).toEqual([{ status: 'failed', reasonKey: 'networking.errors.joinFailed' }]);
  });
});
