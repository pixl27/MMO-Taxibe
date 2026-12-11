// Molecule: what crews show the local player from the synced room state: their place in a bus
// (seated in a role) and, while they have no vehicle and no seat, the buses whose seat for their
// role is free. Pure: reads the state, allocates only the result.
import { DRIVER_ROLE, type CrewRoleId, type SeatChoice } from '@taxibe/shared';

/** The parts of the room state this reads (Colyseus maps have forEach and get). */
export interface CrewRoomView {
  readonly buses?: {
    forEach(callback: (bus: { readonly crew: ReadonlyMapLike }, busId: string) => void): void;
  };
  readonly players?: {
    get(sessionId: string): { readonly name: string; readonly hasVehicle: boolean } | undefined;
  };
}

interface ReadonlyMapLike {
  get(key: string): string | undefined;
  forEach(callback: (value: string, key: string) => void): void;
}

export interface LocalCrew {
  /** Where the local player sits, if anywhere. */
  readonly place: { readonly busId: string; readonly role: CrewRoleId } | undefined;
  /** Buses to pick from: only for a player without a vehicle or seat. */
  readonly choices: readonly SeatChoice[] | undefined;
}

export function localCrew(state: CrewRoomView, sessionId: string, role: CrewRoleId): LocalCrew {
  let place: LocalCrew['place'];
  state.buses?.forEach((bus, busId) => {
    bus.crew.forEach((holder, seat) => {
      if (holder === sessionId) place = { busId, role: seat };
    });
  });
  const me = state.players?.get(sessionId);
  if (place || !me || me.hasVehicle || role === DRIVER_ROLE) return { place, choices: undefined };
  const choices: SeatChoice[] = [];
  state.buses?.forEach((bus, busId) => {
    if (bus.crew.get(role) !== undefined) return;
    const driver = bus.crew.get(DRIVER_ROLE);
    choices.push({ busId, driverName: (driver && state.players?.get(driver)?.name) || '?' });
  });
  choices.sort((a, b) => a.driverName.localeCompare(b.driverName));
  return { place, choices };
}

/** A short text that changes whenever what the player sees changes (to emit only on change). */
export function localCrewKey(crew: LocalCrew): string {
  const place = crew.place ? `${crew.place.busId}/${crew.place.role}` : '-';
  const choices = crew.choices?.map((c) => `${c.busId}:${c.driverName}`).join(',') ?? '-';
  return `${place}|${choices}`;
}
