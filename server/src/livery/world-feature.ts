// Vehicle looks in the world room (M19): a driver says which skin their vehicle wears, the server
// checks it exists and syncs it (`liveries`), so every player sees each bus in its skin. Skins are
// free for now; owning them comes with the cosmetics store (M18).
import { MapSchema, t } from '@colyseus/schema';
import {
  LIVERIES_STATE_FIELD,
  LIVERY_MESSAGES,
  LiveryState,
  parseSkinChoice,
} from '@taxibe/shared';
import type { WorldFeature } from '../networking/index.ts';

export interface LiveryFeatureDependencies {
  /** Whether a skin id exists (shared/data/livery/). */
  readonly knownSkin: (id: string) => boolean;
}

export function createLiveryFeature(deps: LiveryFeatureDependencies): WorldFeature {
  return {
    id: 'livery',
    stateFields: { [LIVERIES_STATE_FIELD]: t.map(LiveryState) },
    create(room) {
      const synced = room.state[LIVERIES_STATE_FIELD] as MapSchema<LiveryState>;
      return {
        messages: {
          [LIVERY_MESSAGES.skin]: (sessionId, payload) => {
            const id = parseSkinChoice(payload);
            if (id === undefined || !deps.knownSkin(id)) return;
            if (!room.players.get(sessionId)?.hasVehicle) return;
            let state = synced.get(sessionId);
            if (!state) synced.set(sessionId, (state = new LiveryState()));
            if (state.skin !== id) state.skin = id;
          },
        },
        step() {
          // A driver who became a rider has no vehicle to paint
          for (const sessionId of synced.keys()) {
            if (!room.players.get(sessionId)?.hasVehicle) synced.delete(sessionId);
          }
        },
        playerLeft(sessionId) {
          synced.delete(sessionId);
        },
      };
    },
  };
}
