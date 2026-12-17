// Organism: traffic rules around the local player. Tells the screen the limit and the next sign,
// and the offenses of the player's bus. Online the server runs the lights and judges (rule 16):
// this reads the phase and its messages. Offline the same shared rules run here, without fines
// (there is no money offline).
//   vehicleTelemetry / ridingChanged / roomJoined / connectionStatusChanged / messageFromServer → in
//   roadSignalChanged / offenseFined                                                            → out
import {
  connectionStatusChanged,
  createOffenseWatch,
  LIGHT_PHASE_STATE_FIELD,
  lightColor,
  messageFromServer,
  offenseFined,
  parseOffenseNotice,
  placeOnStreets,
  ridingChanged,
  roadSignalChanged,
  roomJoined,
  signFor,
  stepLights,
  stopLineDistance,
  TRAFFIC_MESSAGES,
  vehicleTelemetry,
  type EventBus,
  type LightState,
  type RoadSignalView,
  type TrafficConfig,
  type TrafficSigns,
  type VehicleTelemetry,
} from '@taxibe/shared';

export interface TrafficWatch {
  /** Phase of the traffic lights now. */
  readonly phase: number;
  /** Call once per rendered frame. */
  frame(frameSeconds: number): void;
  dispose(): void;
}

const KMH_PER_MS = 3.6;
/** Distances on screen change in these steps. Unit: meters. */
const SHOWN_STEP = 5;

interface TrafficRoomState {
  readonly [LIGHT_PHASE_STATE_FIELD]?: number;
}

export function createTrafficWatch(
  events: EventBus,
  signs: TrafficSigns,
  cfg: TrafficConfig,
): TrafficWatch {
  const lights: LightState = { phase: 0, elapsed: 0 };
  const watch = createOffenseWatch(signs, cfg);
  const toLine = stopLineDistance(signs.streets, cfg);
  const { xs, zs, width } = signs.streets;
  let room: TrafficRoomState | undefined;
  let telemetry: VehicleTelemetry | undefined;
  let shown = '';

  const view = ({ position, yaw, speedKmh }: VehicleTelemetry): RoadSignalView | null => {
    const [x, , z] = position;
    const out = (at: number, lines: readonly number[]): boolean =>
      at < lines[0]! - width / 2 || at > lines.at(-1)! + width / 2;
    if (out(x, xs) || out(z, zs)) return null; // the speed road has no rules
    const tooFast = Math.abs(speedKmh) > cfg.limitKmh + cfg.offenses.toleranceKmh;
    const base = { limitKmh: cfg.limitKmh, tooFast };
    const place = placeOnStreets(signs, x, z, Math.sin(yaw), Math.cos(yaw));
    const kind = place && signFor(place.junction, place.axis);
    const meters = place ? place.toCentre - toLine : 0;
    if (!place || !kind || meters < 0 || meters > cfg.signalWithin) return base;
    return {
      ...base,
      ahead: {
        kind: kind === 'stop' ? kind : lightColor(place.junction, place.axis, lights.phase),
        meters: Math.round(meters / SHOWN_STEP) * SHOWN_STEP,
      },
    };
  };

  const offs = [
    events.on(vehicleTelemetry, (next) => (telemetry = next)),
    events.on(ridingChanged, () => (telemetry = undefined)),
    events.on(roomJoined, ({ state }) => (room = state as TrafficRoomState)),
    events.on(connectionStatusChanged, ({ status }) => {
      if (status === 'offline' || status === 'failed') room = undefined;
    }),
    events.on(messageFromServer, ({ type, payload }) => {
      if (type !== TRAFFIC_MESSAGES.fined) return;
      const notice = parseOffenseNotice(payload);
      if (notice) events.emit(offenseFined, notice);
    }),
  ];

  return {
    get phase() {
      return lights.phase;
    },
    frame(frameSeconds) {
      if (room) lights.phase = room[LIGHT_PHASE_STATE_FIELD] ?? lights.phase;
      else stepLights(lights, frameSeconds, cfg.lights);

      if (telemetry && !room) {
        const speed = telemetry.speedKmh / KMH_PER_MS;
        const motion = {
          x: telemetry.position[0],
          z: telemetry.position[2],
          vx: Math.sin(telemetry.yaw) * speed,
          vz: Math.cos(telemetry.yaw) * speed,
        };
        for (const offense of watch.step(frameSeconds, motion, lights)) {
          events.emit(offenseFined, { offense, fineAriary: 0 });
        }
      }

      const next = telemetry ? view(telemetry) : null;
      const key = JSON.stringify(next);
      if (key === shown) return;
      shown = key;
      events.emit(roadSignalChanged, next);
    },
    dispose() {
      for (const off of offs) off();
    },
  };
}
