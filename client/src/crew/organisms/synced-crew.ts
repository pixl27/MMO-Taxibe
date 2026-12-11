// Organism: crews on this client. Follows the room's synced buses and reports the local player's
// place (localCrewChanged) and the buses they can pick (seatChoicesChanged); turns seat requests
// into Networking messages and the server's refusals into seatRefused.
import {
  CREW_MESSAGES,
  connectionStatusChanged,
  connectRequested,
  DRIVER_ROLE,
  leaveSeatRequested,
  localCrewChanged,
  messageFromServer,
  messageToServer,
  parseCrewChoice,
  parseTakeSeat,
  roomJoined,
  seatChoicesChanged,
  seatRefused,
  seatRequested,
  type CrewRoleId,
  type EventBus,
} from '@taxibe/shared';
import { localCrew, localCrewKey, type CrewRoomView } from '../molecules/seat-choices.ts';

export interface SyncedCrew {
  /** Call once per rendered frame. */
  frame(): void;
  dispose(): void;
}

export function createSyncedCrew(events: EventBus): SyncedCrew {
  let role: CrewRoleId = DRIVER_ROLE;
  let room: { sessionId: string; state: CrewRoomView } | undefined;
  let lastKey = '';

  const reset = (): void => {
    if (lastKey !== '') {
      events.emit(localCrewChanged, undefined);
      events.emit(seatChoicesChanged, undefined);
    }
    room = undefined;
    lastKey = '';
  };

  const offs = [
    events.on(connectRequested, ({ crew }) => {
      role = parseCrewChoice(crew)?.role ?? DRIVER_ROLE;
    }),
    events.on(roomJoined, ({ sessionId, state }) => {
      room = { sessionId, state: state as CrewRoomView };
      lastKey = '';
    }),
    events.on(connectionStatusChanged, ({ status }) => {
      if (status === 'offline' || status === 'failed') reset();
    }),
    events.on(seatRequested, ({ busId }) =>
      events.emit(messageToServer, { type: CREW_MESSAGES.takeSeat, payload: { busId } }),
    ),
    events.on(leaveSeatRequested, () =>
      events.emit(messageToServer, { type: CREW_MESSAGES.leaveSeat, payload: {} }),
    ),
    events.on(messageFromServer, ({ type, payload }) => {
      if (type !== CREW_MESSAGES.seatRefused) return;
      const refused = parseTakeSeat(payload);
      if (refused) events.emit(seatRefused, refused);
    }),
  ];

  return {
    frame() {
      if (!room) return;
      const crew = localCrew(room.state, room.sessionId, role);
      const key = localCrewKey(crew);
      if (key === lastKey) return;
      const [oldPlace] = lastKey.split('|');
      lastKey = key;
      if (oldPlace !== key.split('|')[0]) events.emit(localCrewChanged, crew.place);
      events.emit(seatChoicesChanged, crew.choices && { role, buses: crew.choices });
    },
    dispose() {
      for (const off of offs) off();
    },
  };
}
