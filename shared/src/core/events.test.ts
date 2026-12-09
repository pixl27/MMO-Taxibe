import { describe, expect, it, vi } from 'vitest';
import { createEventBus, defineEvent } from './events.ts';

const busArrived = defineEvent<{ stop: string }>('test.busArrived');
const other = defineEvent<number>('test.other');

describe('event bus', () => {
  it('delivers payloads to listeners of that event only', () => {
    const bus = createEventBus();
    const arrived = vi.fn();
    const otherListener = vi.fn();
    bus.on(busArrived, arrived);
    bus.on(other, otherListener);
    bus.emit(busArrived, { stop: 'Analakely' });
    expect(arrived).toHaveBeenCalledWith({ stop: 'Analakely' });
    expect(otherListener).not.toHaveBeenCalled();
  });

  it('unsubscribes', () => {
    const bus = createEventBus();
    const listener = vi.fn();
    const off = bus.on(other, listener);
    off();
    bus.emit(other, 1);
    expect(listener).not.toHaveBeenCalled();
  });

  it('calls once-listeners a single time', () => {
    const bus = createEventBus();
    const listener = vi.fn();
    bus.once(other, listener);
    bus.emit(other, 1);
    bus.emit(other, 2);
    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith(1);
  });

  it('keeps delivering when a listener throws, then reports it', () => {
    const errors: unknown[] = [];
    const bus = createEventBus({ onListenerError: (error) => errors.push(error) });
    const after = vi.fn();
    bus.on(other, () => {
      throw new Error('boom');
    });
    bus.on(other, after);
    bus.emit(other, 1);
    expect(after).toHaveBeenCalled();
    expect(errors).toHaveLength(1);
  });

  it('rethrows listener errors after delivery when no handler is given', () => {
    const bus = createEventBus();
    const after = vi.fn();
    bus.on(other, () => {
      throw new Error('boom');
    });
    bus.on(other, after);
    expect(() => bus.emit(other, 1)).toThrow(AggregateError);
    expect(after).toHaveBeenCalled();
  });
});
