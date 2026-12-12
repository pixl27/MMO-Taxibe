// Going through a circle of the city (to the speed road and back): the server checks that the
// player drives a vehicle stopped in that circle (rule 16), then has it placed at the arrival.
import {
  KMH_PER_MPS,
  TRAVEL_MESSAGE,
  vehiclePlaced,
  type CityConfig,
  type CityPortal,
  type EventBus,
} from '@taxibe/shared';
import type { WorldFeature } from '../networking/index.ts';

export interface TravelFeatureOptions {
  readonly events: EventBus;
  readonly portals: readonly CityPortal[];
  readonly doors: CityConfig['testCity']['doors'];
}

export function createTravelFeature(o: TravelFeatureOptions): WorldFeature {
  return {
    id: 'travel',
    create: (room) => ({
      messages: {
        [TRAVEL_MESSAGE](sessionId, payload) {
          const portal = o.portals.find(({ id }) => id === payload);
          const player = room.players.get(sessionId);
          if (!portal || !player?.hasVehicle) return;
          const [x, z] = portal.door;
          const speedKmh = Math.hypot(player.vx, player.vz) * KMH_PER_MPS;
          // Twice the stop speed: the client may have asked a moment before rolling a little
          if (Math.hypot(player.x - x, player.z - z) > o.doors.enterRadius) return;
          if (speedKmh > o.doors.stopSpeedKmh * 2) return;
          o.events.emit(vehiclePlaced, { roomId: room.roomId, sessionId, ...portal.arrival });
        },
      },
    }),
  };
}
