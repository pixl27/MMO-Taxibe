// Room registry: modules register the kinds of game rooms they provide (e.g. a city-area room);
// Networking (M5) reads the registry and exposes them through Colyseus. Core stays independent
// of the network library, so the definition type is decided by M5.

export interface RoomRegistry<Definition = unknown> {
  register(name: string, definition: Definition): void;
  get(name: string): Definition | undefined;
  names(): string[];
}

export function createRoomRegistry<Definition = unknown>(): RoomRegistry<Definition> {
  const rooms = new Map<string, Definition>();
  return {
    register(name, definition) {
      if (rooms.has(name)) throw new Error(`Room "${name}" is already registered`);
      rooms.set(name, definition);
    },
    get: (name) => rooms.get(name),
    names: () => [...rooms.keys()].sort(),
  };
}
