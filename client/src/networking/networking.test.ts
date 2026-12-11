import {
  connectionStatusChanged,
  connectRequested,
  disconnectRequested,
  JOIN_ERRORS,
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

  async function setup() {
    const opened: SessionOptions[] = [];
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
      },
    ];
    const fakeSession = (options: SessionOptions): Promise<Session> => {
      opened.push(options);
      options.onStatus({ status: 'connected', sessionId: 'me' });
      return Promise.resolve({
        sessionId: 'me',
        state: roomState,
        setIntent: (intent) => void intents.push({ ...intent }),
        frame: () => players,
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
      left: () => left,
    };
  }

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
});
