import { describe, expect, it } from 'vitest';
import { createHeldSeatStore, type SeatStorage } from './held-seat.ts';

function memory(): SeatStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe('held seat store', () => {
  it('keeps, reads back and forgets the seat', () => {
    const storage = memory();
    const store = createHeldSeatStore(storage, 'seat');
    expect(store.read()).toBeUndefined();
    store.save({ token: 'room:abc', name: 'Rabe', crew: { role: 'driver' } });
    expect(store.read()).toEqual({ token: 'room:abc', name: 'Rabe', crew: { role: 'driver' } });
    store.save({ token: 'room:def', name: 'Rabe' });
    expect(store.read()).toEqual({ token: 'room:def', name: 'Rabe' });
    store.clear();
    expect(store.read()).toBeUndefined();
  });

  it('ignores anything malformed in storage (it is untrusted)', () => {
    const storage = memory();
    const store = createHeldSeatStore(storage, 'seat');
    for (const junk of [
      '{',
      '42',
      '"x"',
      '{"token":"","name":"R"}',
      '{"token":"t"}',
      '{"token":1,"name":"R"}',
    ]) {
      storage.data.set('seat', junk);
      expect(store.read()).toBeUndefined();
    }
  });

  it('works without storage, and when storage throws (blocked)', () => {
    expect(createHeldSeatStore(undefined, 'seat').read()).toBeUndefined();
    const blocked: SeatStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    const store = createHeldSeatStore(blocked, 'seat');
    expect(() => store.save({ token: 't', name: 'R' })).not.toThrow();
    expect(() => store.clear()).not.toThrow();
  });
});
