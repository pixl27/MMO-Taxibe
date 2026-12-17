// Traffic rules in the world room (M11, design notes 1.7): runs the traffic lights and judges
// every driven bus from its own simulated motion, never from what a client says (rule 16). An
// offense fines the bus at once (fineCharged) and tells its whole crew, who share the cost.
// shortcut: no cop has to see it; tie fines to a cop nearby once police exist (M11).
import { t } from '@colyseus/schema';
import {
  busAccount,
  createOffenseWatch,
  fineCharged,
  LIGHT_PHASE_STATE_FIELD,
  stepLights,
  TRAFFIC_MESSAGES,
  type EventBus,
  type LightState,
  type OffenseNotice,
  type OffenseWatch,
  type TrafficConfig,
  type TrafficServerConfig,
  type TrafficSigns,
} from '@taxibe/shared';
import type { WorldFeature } from '../networking/index.ts';

export interface TrafficFeatureDependencies {
  readonly events: EventBus;
  readonly signs: TrafficSigns;
  readonly config: TrafficConfig;
  readonly fines: TrafficServerConfig['fineAriary'];
}

export function createTrafficFeature(deps: TrafficFeatureDependencies): WorldFeature {
  const { events, signs, config, fines } = deps;
  return {
    id: 'traffic',
    stateFields: { [LIGHT_PHASE_STATE_FIELD]: t.uint8().default(0) },
    create(room) {
      const lights: LightState = { phase: 0, elapsed: 0 };
      const watches = new Map<string, OffenseWatch>();

      const fine = (busId: string, notice: OffenseNotice): void => {
        events.emit(fineCharged, {
          roomId: room.roomId,
          bus: busAccount(busId),
          amount: notice.fineAriary,
          ref: `offense ${notice.offense}`,
        });
        for (const [sessionId, player] of room.players) {
          if (sessionId === busId || player.ridesWith === busId) {
            room.send(sessionId, TRAFFIC_MESSAGES.fined, notice);
          }
        }
      };

      return {
        step(dtSeconds) {
          stepLights(lights, dtSeconds, config.lights);
          room.state[LIGHT_PHASE_STATE_FIELD] = lights.phase;
          for (const [sessionId, player] of room.players) {
            // The server brakes the bus of a dropped driver: not their driving
            if (!player.hasVehicle || !player.connected) continue;
            let watch = watches.get(sessionId);
            if (!watch) watches.set(sessionId, (watch = createOffenseWatch(signs, config)));
            for (const offense of watch.step(dtSeconds, player, lights)) {
              fine(sessionId, { offense, fineAriary: fines[offense] });
            }
          }
        },
        playerLeft(sessionId) {
          watches.delete(sessionId);
        },
      };
    },
  };
}
