// One connection to the world room: joins, sends one input per server step, predicts the local
// player (applies inputs at once, corrects smoothly from the server) and interpolates the rest.
import { Client, Predict, type EndpointSettings, type Room } from '@colyseus/sdk';
import {
  applyMoveInput,
  JOIN_ERROR_KEYS,
  MoveInput,
  WORLD_ROOM,
  type ClientNetworkConfig,
  type ConnectionStatusPayload,
  type MoverInput,
  type PlayerView,
  type WorldState,
} from '@taxibe/shared';

const JOIN_FAILED_KEY = 'networking.errors.joinFailed';

export interface SessionOptions {
  readonly endpoint: EndpointSettings;
  readonly name: string;
  readonly config: ClientNetworkConfig;
  readonly onStatus: (status: ConnectionStatusPayload) => void;
}

export interface Session {
  readonly sessionId: string;
  /** The room's synced state (updated in place by Colyseus). */
  readonly state: unknown;
  /** Input used for the next steps; kept until changed. */
  setIntent(intent: MoverInput): void;
  /** Call once per rendered frame. Sends due inputs and returns every player to draw. */
  frame(nowMs: number): readonly PlayerView[];
  /** Leaves the room on purpose (no reconnection). */
  leave(): Promise<void>;
}

interface MutableView {
  sessionId: string;
  name: string;
  x: number;
  z: number;
  heading: number;
  connected: boolean;
  local: boolean;
}

/** Translation key for a failed join, from the server's error code. */
export function joinErrorKey(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  return (typeof code === 'number' && JOIN_ERROR_KEYS[code]) || JOIN_FAILED_KEY;
}

export async function openSession(options: SessionOptions): Promise<Session> {
  const { config, onStatus } = options;
  const client = new Client(options.endpoint);
  onStatus({ status: 'connecting' });

  let room: Room<unknown, WorldState>;
  try {
    room = await client.joinOrCreate<WorldState>(WORLD_ROOM, { name: options.name });
  } catch (error) {
    onStatus({ status: 'failed', reasonKey: joinErrorKey(error) });
    throw error;
  }

  room.reconnection.maxRetries = config.reconnect.maxRetries;
  room.reconnection.minDelay = config.reconnect.minDelayMs;
  room.reconnection.maxDelay = config.reconnect.maxDelayMs;
  room.reconnection.minUptime = config.reconnect.minUptimeMs;

  const sessionId = room.sessionId;
  let leaving = false;
  room.onDrop(() => onStatus({ status: 'dropped', sessionId }));
  room.onReconnect(() => onStatus({ status: 'reconnected', sessionId }));
  room.onLeave(() => {
    onStatus(
      leaving ? { status: 'offline' } : { status: 'failed', sessionId, reasonKey: JOIN_FAILED_KEY },
    );
  });

  const input = room.input({ type: MoveInput, mode: 'reliable' });
  const predict = Predict.get(room, { mode: 'lerp', delay: config.interpolationDelayMs });
  predict.attachAll('players', { fields: ['x', 'z'] });

  // The local player's entry may arrive with the first state patch, after joining
  let predicting = false;
  const intent = { throttle: 0, steer: 0 };
  const views: MutableView[] = [];

  function ensureReconciler(): void {
    if (predicting) return;
    const me = room.state.players?.get(sessionId);
    if (!me) return;
    predicting = true;
    predict.reconciler(me, {
      input,
      fields: ['x', 'z', 'heading'],
      smoothMs: config.correctionSmoothingMs,
      step: (ctx, state, command) => applyMoveInput(state, command, ctx.dt, config.testMover),
    });
  }

  onStatus({ status: 'connected', sessionId });

  return {
    sessionId,
    state: room.state,
    setIntent(next) {
      intent.throttle = next.throttle;
      intent.steer = next.steer;
    },
    frame(nowMs) {
      ensureReconciler();
      const steps = predict.tick(nowMs);
      for (let i = 0; i < steps; i++) {
        input.data.throttle = intent.throttle;
        input.data.steer = intent.steer;
        input.send();
      }
      let count = 0;
      room.state.players?.forEach((player, id) => {
        const view = (views[count] ??= {} as MutableView);
        view.sessionId = id;
        view.name = player.name;
        view.x = predict.value(player, 'x');
        view.z = predict.value(player, 'z');
        // Predicted for the local player (the reconciler overlays it), raw for the others
        view.heading = predict.value(player, 'heading');
        view.connected = player.connected;
        view.local = id === sessionId;
        count++;
      });
      views.length = count;
      return views;
    },
    async leave() {
      leaving = true;
      predict.dispose();
      await room.leave(true);
    },
  };
}
