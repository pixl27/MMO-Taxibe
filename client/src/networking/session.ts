// One connection to the world room: joins, sends one input per server step, predicts the local
// player (applies inputs at once, corrects smoothly from the server) and interpolates the rest.
// The local player is predicted with the vehicle driving offers (real physics, rolled back and
// replayed on each server answer), or with the test-mover dot when there is none (sandboxes).
// A player without a vehicle of their own (a receveur riding a bus) is not predicted and sends
// no input: the server moves them with the bus. Modules' own messages go both ways.
// With a reconnection token it takes back a seat the server still holds (a reloaded tab) instead
// of joining; if the seat is gone it reports 'offline' quietly, so the start box simply shows.
import { Client, Predict, type EndpointSettings, type Room } from '@colyseus/sdk';
import {
  applyMoveInput,
  JOIN_ERROR_KEYS,
  MoveInput,
  WORLD_ROOM,
  type ClientNetworkConfig,
  type ConnectionStatusPayload,
  type MoveIntent,
  type PlayerState,
  type PlayerView,
  type PoseFields,
  type PredictedVehicle,
  type WorldState,
} from '@taxibe/shared';

/** Translation key shown when joining fails for a reason the server didn't name. */
export const JOIN_FAILED_KEY = 'networking.errors.joinFailed';

export interface SessionOptions {
  readonly endpoint: EndpointSettings;
  readonly name: string;
  /** Crew choice, sent with the join unread (crews, M8). */
  readonly crew?: unknown;
  readonly config: ClientNetworkConfig;
  readonly onStatus: (status: ConnectionStatusPayload) => void;
  /** Every message the server sends to this client, by type. */
  readonly onMessage?: (type: string, payload: unknown) => void;
  /** The local vehicle to predict with, read when the local player first appears. */
  readonly vehicle?: () => PredictedVehicle | undefined;
  /** Take back the seat with this reconnection token instead of joining. */
  readonly resumeToken?: string;
  /** The seat's reconnection token, once joined and after each reconnection (to keep it). */
  readonly onToken?: (token: string) => void;
}

export interface Session {
  readonly sessionId: string;
  /** The room's synced state (updated in place by Colyseus). */
  readonly state: unknown;
  /** Input used for the next steps; kept until changed (a reset is sent once). */
  setIntent(intent: MoveIntent): void;
  /** Call once per rendered frame. Sends due inputs and returns every player to draw. */
  frame(nowMs: number): readonly PlayerView[];
  /** Sends a module's own message to the server. */
  send(type: string, payload: unknown): void;
  /** Leaves the room on purpose (no reconnection). */
  leave(): Promise<void>;
}

type MutableView = PoseFields & {
  sessionId: string;
  name: string;
  heading: number;
  connected: boolean;
  local: boolean;
  hasVehicle: boolean;
  ridesWith: string;
};

const POSE_FIELDS = ['x', 'y', 'z', 'qx', 'qy', 'qz', 'qw'] as const;

/** Slerp-free pose blend: lerp, then renormalize (poses one step apart are close). */
function blendPose(a: PoseFields, b: PoseFields, t: number, out: PoseFields): PoseFields {
  // Shortest way round: q and -q are the same rotation
  const sign = a.qx * b.qx + a.qy * b.qy + a.qz * b.qz + a.qw * b.qw < 0 ? -1 : 1;
  out.x = a.x + (b.x - a.x) * t;
  out.y = a.y + (b.y - a.y) * t;
  out.z = a.z + (b.z - a.z) * t;
  out.qx = a.qx + (sign * b.qx - a.qx) * t;
  out.qy = a.qy + (sign * b.qy - a.qy) * t;
  out.qz = a.qz + (sign * b.qz - a.qz) * t;
  out.qw = a.qw + (sign * b.qw - a.qw) * t;
  return normalizeRotation(out);
}

function normalizeRotation<T extends PoseFields>(pose: T): T {
  const length = Math.hypot(pose.qx, pose.qy, pose.qz, pose.qw) || 1;
  pose.qx /= length;
  pose.qy /= length;
  pose.qz /= length;
  pose.qw /= length;
  return pose;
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
    const join =
      options.crew === undefined
        ? { name: options.name }
        : { name: options.name, crew: options.crew };
    room =
      options.resumeToken === undefined
        ? await client.joinOrCreate<WorldState>(WORLD_ROOM, join)
        : await client.reconnect<WorldState>(options.resumeToken);
  } catch (error) {
    // A seat that is gone (held too long, or taken back elsewhere) is not an error to show
    onStatus(
      options.resumeToken === undefined
        ? { status: 'failed', reasonKey: joinErrorKey(error) }
        : { status: 'offline' },
    );
    throw error;
  }
  options.onToken?.(room.reconnectionToken);

  room.reconnection.maxRetries = config.reconnect.maxRetries;
  room.reconnection.minDelay = config.reconnect.minDelayMs;
  room.reconnection.maxDelay = config.reconnect.maxDelayMs;
  room.reconnection.minUptime = config.reconnect.minUptimeMs;

  const sessionId = room.sessionId;
  let leaving = false;
  room.onMessage('*', (type, payload) => options.onMessage?.(String(type), payload));
  room.onDrop(() => onStatus({ status: 'dropped', sessionId }));
  room.onReconnect(() => {
    options.onToken?.(room.reconnectionToken);
    onStatus({ status: 'reconnected', sessionId });
  });
  room.onLeave(() => {
    stopPrediction();
    onStatus(
      leaving ? { status: 'offline' } : { status: 'failed', sessionId, reasonKey: JOIN_FAILED_KEY },
    );
  });

  const input = room.input({ type: MoveInput, mode: 'reliable' });
  const predict = Predict.get(room, { mode: 'lerp', delay: config.interpolationDelayMs });
  predict.attachAll('players', { fields: [...POSE_FIELDS] });

  // The local player's entry may arrive with the first state patch, after joining
  let predicting = false;
  /** The local player has a vehicle of their own: predicted, and sends input. */
  let drives = false;
  let vehicle: PredictedVehicle | undefined;
  let localPose: (() => PoseFields) | undefined;
  const intent = { throttle: 0, steer: 0, handbrake: false, reset: false };
  const views: MutableView[] = [];

  function predictVehicle(me: PlayerState, predicted: PredictedVehicle): void {
    const sim = predict.sim({
      input,
      world: {},
      smoothMs: config.correctionSmoothingMs,
      snap: config.correctionSnapMeters,
      step: (ctx, _world, command) => predicted.step(command, ctx.dt, !ctx.isReplay),
      adopt: () => predicted.adopt(me),
      pose: () => predicted.pose(),
      interpolate: (a, b, t) => blendPose(a, b, t, { ...a }),
    });
    localPose = () => sim.pose();
    predicted.attach(true);
  }

  function ensurePrediction(): void {
    if (predicting) return;
    const me = room.state.players?.get(sessionId);
    if (!me) return;
    predicting = true;
    drives = me.hasVehicle;
    if (!drives) return;
    vehicle = options.vehicle?.();
    if (vehicle) {
      predictVehicle(me, vehicle);
      return;
    }
    predict.reconciler(me, {
      input,
      fields: ['x', 'z', 'heading'],
      smoothMs: config.correctionSmoothingMs,
      step: (ctx, state, command) => applyMoveInput(state, command, ctx.dt, config.testMover),
    });
  }

  function stopPrediction(): void {
    vehicle?.attach(false);
    vehicle = undefined;
    localPose = undefined;
  }

  onStatus({ status: 'connected', sessionId });

  return {
    sessionId,
    state: room.state,
    setIntent(next) {
      intent.throttle = next.throttle;
      intent.steer = next.steer;
      intent.handbrake = next.handbrake ?? false;
      // A reset waits for the next step; a later intent without one does not cancel it
      intent.reset ||= next.reset ?? false;
    },
    frame(nowMs) {
      ensurePrediction();
      const steps = predict.tick(nowMs);
      for (let i = 0; drives && i < steps; i++) {
        input.data.throttle = intent.throttle;
        input.data.steer = intent.steer;
        input.data.handbrake = intent.handbrake;
        input.data.reset = intent.reset;
        intent.reset = false;
        input.send();
      }
      let count = 0;
      room.state.players?.forEach((player, id) => {
        const view = (views[count] ??= {} as MutableView);
        const local = id === sessionId;
        view.sessionId = id;
        view.name = player.name;
        // Predicted for the local vehicle, smoothed from the server for the others
        const pose = local ? localPose?.() : undefined;
        for (const field of POSE_FIELDS)
          view[field] = pose ? pose[field] : predict.value(player, field);
        normalizeRotation(view);
        // Predicted for the local dot (the reconciler overlays it), raw for the others
        view.heading = predict.value(player, 'heading');
        view.connected = player.connected;
        view.local = local;
        view.hasVehicle = player.hasVehicle;
        view.ridesWith = player.ridesWith;
        count++;
      });
      views.length = count;
      return views;
    },
    send(type, payload) {
      room.send(type, payload);
    },
    async leave() {
      leaving = true;
      stopPrediction();
      predict.dispose();
      await room.leave(true);
    },
  };
}
