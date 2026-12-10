// Networking (M5), client part. Driven by events, so other modules never touch Colyseus:
//   connectRequested / disconnectRequested / moveIntentChanged  → in
//   connectionStatusChanged / roomJoined / playersRendered      → out
import {
  clientNetworkConfig,
  connectionStatusChanged,
  connectRequested,
  disconnectRequested,
  moveIntentChanged,
  playersRendered,
  roomJoined,
  type ConnectionStatusPayload,
  type MoverInput,
  type PlayerView,
} from '@taxibe/shared';
import { defineClientModule, type ClientContext, type ClientModule } from '../core/index.ts';
import { serverEndpoint, type PageLocation } from './endpoint.ts';
import { openSession, type Session, type SessionOptions } from './session.ts';

export interface NetworkingModuleOptions {
  /** Replaces the real connection (tests). */
  readonly openSession?: (options: SessionOptions) => Promise<Session>;
  /** Defaults to the page's location. */
  readonly location?: PageLocation;
  /** Defaults to performance.now(). */
  readonly now?: () => number;
}

export function createNetworkingModule(options: NetworkingModuleOptions = {}): ClientModule {
  const open = options.openSession ?? openSession;
  const now = options.now ?? (() => performance.now());
  let context: ClientContext | undefined;
  let session: Session | undefined;
  let connecting = false;
  const intent: { throttle: number; steer: number } = { throttle: 0, steer: 0 };
  const rendered: { players: readonly PlayerView[] } = { players: [] };

  function setStatus(status: ConnectionStatusPayload): void {
    context?.events.emit(connectionStatusChanged, status);
  }

  async function connect(name: string): Promise<void> {
    if (!context || session || connecting) return;
    connecting = true;
    const config = context.config.get(clientNetworkConfig);
    try {
      session = await open({
        endpoint: serverEndpoint(options.location ?? window.location, config.path),
        name,
        config,
        onStatus: (status) => {
          if (status.status === 'failed' || status.status === 'offline') session = undefined;
          setStatus(status);
        },
      });
      session.setIntent(intent);
      context.events.emit(roomJoined, { sessionId: session.sessionId, state: session.state });
    } catch (error) {
      // The session already reported 'failed' with a reason; keep the detail in the log
      context.logger.warn('Could not join the room', error);
    } finally {
      connecting = false;
    }
  }

  return defineClientModule({
    id: 'networking',
    init(ctx) {
      context = ctx;
      ctx.events.on(connectRequested, ({ name }) => void connect(name));
      ctx.events.on(disconnectRequested, () => {
        const leaving = session;
        session = undefined;
        void leaving?.leave();
      });
      ctx.events.on(moveIntentChanged, (next: MoverInput) => {
        intent.throttle = next.throttle;
        intent.steer = next.steer;
        session?.setIntent(intent);
      });
    },
    frame() {
      if (!session || !context) return;
      rendered.players = session.frame(now());
      context.events.emit(playersRendered, rendered);
    },
    dispose() {
      void session?.leave();
      session = undefined;
    },
  });
}

export default createNetworkingModule();
