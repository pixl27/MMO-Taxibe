import { describe, expect, it } from 'vitest';
import { createRoleRegistry } from './atoms/role-registry.ts';
import { localCrew, localCrewKey, type CrewRoomView } from './molecules/seat-choices.ts';

function room(
  buses: Record<string, Record<string, string>>,
  players: Record<string, { name: string; hasVehicle: boolean }>,
): CrewRoomView {
  return {
    buses: {
      forEach: (callback) => {
        for (const [busId, crew] of Object.entries(buses)) {
          callback({ crew: new Map(Object.entries(crew)) }, busId);
        }
      },
    },
    players: { get: (id) => players[id] },
  };
}

const players = {
  rabe: { name: 'Rabe', hasVehicle: true },
  bema: { name: 'Bema', hasVehicle: true },
  koto: { name: 'Koto', hasVehicle: false },
  soa: { name: 'Soa', hasVehicle: false },
};

describe('crews on the client', () => {
  it('lists the buses whose seat for the role is free, by driver name', () => {
    const state = room(
      { rabe: { driver: 'rabe' }, bema: { driver: 'bema', receveur: 'soa' } },
      players,
    );
    expect(localCrew(state, 'koto', 'receveur')).toEqual({
      place: undefined,
      choices: [{ busId: 'rabe', driverName: 'Rabe' }],
    });
  });

  it('reports the seat once taken, and offers no list to drivers or seated players', () => {
    const state = room({ rabe: { driver: 'rabe', receveur: 'koto' } }, players);
    expect(localCrew(state, 'koto', 'receveur')).toEqual({
      place: { busId: 'rabe', role: 'receveur' },
      choices: undefined,
    });
    expect(localCrew(state, 'rabe', 'driver')).toEqual({
      place: { busId: 'rabe', role: 'driver' },
      choices: undefined,
    });
  });

  it('changes its key only when what the player sees changes', () => {
    const before = room({ rabe: { driver: 'rabe' } }, players);
    const after = room({ rabe: { driver: 'rabe' }, bema: { driver: 'bema' } }, players);
    const key = localCrewKey(localCrew(before, 'koto', 'receveur'));
    expect(localCrewKey(localCrew(before, 'koto', 'receveur'))).toBe(key);
    expect(localCrewKey(localCrew(after, 'koto', 'receveur'))).not.toBe(key);
  });

  it('offers the driver first, then the registered roles, each once', () => {
    const roles = createRoleRegistry();
    const receveur = { id: 'receveur', nameKey: 'receveur.role', collectsFares: true };
    roles.add(receveur);
    expect(roles.list().map((role) => role.id)).toEqual(['driver', 'receveur']);
    expect(() => roles.add(receveur)).toThrow(/twice/);
  });
});
