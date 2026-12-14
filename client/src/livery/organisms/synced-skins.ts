// Organism: skins across the network. Tells the server the skin on the player's own vehicle (when
// joining, when driving again after riding, when they pick one), and paints the other players'
// vehicles in the skins the server syncs, so everyone (their receveur included) sees each bus as
// its driver chose it.
//   roomJoined / connectionStatusChanged / ridingChanged / skinApplied → in
//   messageToServer / otherSkinApplied                                 → out
import type { Object3D } from 'three';
import {
  connectionStatusChanged,
  LIVERIES_STATE_FIELD,
  LIVERY_MESSAGES,
  messageToServer,
  otherSkinApplied,
  ridingChanged,
  roomJoined,
  skinApplied,
  type EventBus,
  type LiverySlot,
} from '@taxibe/shared';
import type { SkinMaterials } from '../molecules/skin-materials.ts';
import { createVehiclePainter, type VehiclePainter } from './vehicle-painter.ts';

/** The part of the room state this reads (synced by Colyseus). */
interface LiveryRoomState {
  readonly [LIVERIES_STATE_FIELD]?: {
    forEach(callback: (look: { readonly skin: string }, sessionId: string) => void): void;
  };
}

export interface SyncedSkinsOptions {
  readonly events: EventBus;
  /** A skin's materials, or undefined for an unknown id. */
  readonly materialsOf: (id: string) => SkinMaterials | undefined;
  /** Which model material is which livery slot (the vehicle data). */
  readonly slots: () => Readonly<Record<string, LiverySlot>>;
  /** Another player's visible vehicle (driving's otherVehicle). */
  readonly vehicleOf: (sessionId: string) => Object3D | undefined;
}

export interface SyncedSkins {
  /** Call once per rendered frame. */
  frame(): void;
  dispose(): void;
}

interface Painted {
  readonly object: Object3D;
  readonly painter: VehiclePainter;
  skin: string;
  /** Still in the room state this frame. */
  seen: boolean;
}

export function createSyncedSkins(o: SyncedSkinsOptions): SyncedSkins {
  const { events } = o;
  let state: LiveryRoomState | undefined;
  /** The skin on the player's own vehicle, as last applied. */
  let mine: string | undefined;
  const painted = new Map<string, Painted>();

  const tellServer = (): void => {
    if (state && mine !== undefined)
      events.emit(messageToServer, { type: LIVERY_MESSAGES.skin, payload: { id: mine } });
  };
  const forget = (sessionId: string): void => {
    painted.get(sessionId)?.painter.dispose();
    painted.delete(sessionId);
  };

  const offs = [
    events.on(roomJoined, (room) => {
      state = room.state as LiveryRoomState;
      tellServer();
    }),
    events.on(connectionStatusChanged, ({ status }) => {
      if (status !== 'offline' && status !== 'failed') return;
      state = undefined;
      for (const sessionId of [...painted.keys()]) forget(sessionId);
    }),
    events.on(skinApplied, ({ id }) => {
      mine = id;
      tellServer();
    }),
    // A rider has no vehicle to paint; driving again, theirs needs its skin back on the server
    events.on(ridingChanged, (ride) => {
      if (ride === null) tellServer();
    }),
  ];

  return {
    frame() {
      const looks = state?.[LIVERIES_STATE_FIELD];
      if (!looks) return;
      for (const entry of painted.values()) entry.seen = false;
      looks.forEach(({ skin }, sessionId) => {
        const object = o.vehicleOf(sessionId);
        let entry = painted.get(sessionId);
        if (entry && entry.object !== object) {
          forget(sessionId);
          entry = undefined;
        }
        if (!object) return;
        const materials = o.materialsOf(skin);
        if (!materials) return;
        if (!entry) {
          entry = {
            object,
            painter: createVehiclePainter(object, o.slots()),
            skin: '',
            seen: true,
          };
          painted.set(sessionId, entry);
        }
        entry.seen = true;
        if (entry.skin === skin) return;
        entry.skin = skin;
        entry.painter.paint(materials);
        events.emit(otherSkinApplied, { sessionId, id: skin });
      });
      // Gone from the state (left, or riding now): back to the model's look
      for (const [sessionId, entry] of painted) if (!entry.seen) forget(sessionId);
    },
    dispose() {
      for (const off of offs) off();
      for (const sessionId of [...painted.keys()]) forget(sessionId);
    },
  };
}
