import { describe, expect, it } from 'vitest';
import { createRoomRegistry } from './rooms.ts';

describe('room registry', () => {
  it('registers and lists rooms', () => {
    const rooms = createRoomRegistry<{ maxPlayers: number }>();
    rooms.register('tana-center', { maxPlayers: 20 });
    rooms.register('analakely', { maxPlayers: 20 });
    expect(rooms.get('tana-center')).toEqual({ maxPlayers: 20 });
    expect(rooms.names()).toEqual(['analakely', 'tana-center']);
  });

  it('rejects duplicate names', () => {
    const rooms = createRoomRegistry();
    rooms.register('a', {});
    expect(() => rooms.register('a', {})).toThrow('already registered');
  });
});
