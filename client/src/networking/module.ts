// Networking (M5), client part. Driven by events, so other modules never touch Colyseus:
//   connectRequested / disconnectRequested / moveIntentChanged / localVehicleOffered /
//   messageToServer                                                                    → in
//   connectionStatusChanged / roomJoined / playersRendered / messageFromServer         → out
import {
  clientNetworkConfig,
  connectionStatusChanged,
  connectRequested,
  disconnectRequested,
  localVehicleOffered,
  messageFromServer,
  messageToServer,
  moveIntentChanged,
  playersRendered,
  roomJoined,
  type ConnectionStatusPayload,
  type MoveIntent,
  type PlayerView,
  type PredictedVehicle,
} from '@taxibe/shared';
import { defineClientModule, type ClientContext, type ClientModule } from '../core/index.ts';
import { serverEndpoint, type PageLocation } from './endpoint.ts';
import { JOIN_FAILED_KEY, openSession, type Session, type SessionOptions } from './session.ts';

export interface NetworkingModuleOptions {
  /** Replaces the real connection (tests). */
  readonly openSession?: (options: SessionOptions) => Promise<Session>;
  /** Defaults to the page's location. */
  readonly location?: PageLocation;
  /** Game server on another origin; defaults to the VITE_GAME_SERVER_URL build setting. */
  readonly serverUrl?: string;
  /** Defaults to performance.now(). */
  readonly now?: () => number;
}

export function createNetworkingModule(options: NetworkingModuleOptions = {}): ClientModule {
  const open = options.openSession ?? openSession;
  const now = options.now ?? (() => performance.now());
  let context: ClientContext | undefined;
  let session: Session | undefined;
  let connecting = false;
  let intent: MoveIntent = { throttle: 0, steer: 0, handbrake: false, reset: false };
  let vehicle: PredictedVehicle | undefined;
  const rendered: { players: readonly PlayerView[] } = { players: [] };

  function setStatus(status: ConnectionStatusPayload): void {
    context?.events.emit(connectionStatusChanged, status);
  }

  async function connect(name: string, crew: unknown): Promise<void> {
    if (!context || session || connecting) return;
    connecting = true;
    const config = context.config.get(clientNetworkConfig);
    let endpoint: ReturnType<typeof serverEndpoint>;
    try {
      endpoint = serverEndpoint(
        options.location ?? window.location,
        config.path,
        options.serverUrl ?? import.meta.env.VITE_GAME_SERVER_URL,
      );
    } catch (error) {
      // A wrong build setting: show it as a failed connection, with the detail in the log
      context.logger.error('Game server address is invalid', error);
      setStatus({ status: 'failed', reasonKey: JOIN_FAILED_KEY });
      connecting = false;
      return;
    }
    try {
      session = await open({
        endpoint,
        name,
        crew,
        config,
        onMessage: (type, payload) => context?.events.emit(messageFromServer, { type, payload }),
        vehicle: () => vehicle,
        onStatus: (status) => {
          if (status.status === 'failed' || status.status === 'offline') session = undefined;
          setStatus(status);
        },
      });
      session.setIntent({ ...intent, reset: false });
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
      ctx.events.on(connectRequested, ({ name, crew }) => void connect(name, crew));
      ctx.events.on(messageToServer, ({ type, payload }) => session?.send(type, payload));
      ctx.events.on(disconnectRequested, () => {
        const leaving = session;
        session = undefined;
        void leaving?.leave();
      });
      ctx.events.on(moveIntentChanged, (next) => {
        intent = { throttle: next.throttle, steer: next.steer, handbrake: next.handbrake ?? false };
        session?.setIntent(next);
      });
      ctx.events.on(localVehicleOffered, (offer) => (vehicle = offer.vehicle));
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
