// Typed event bus: lets modules talk without importing each other's internals.
// A module defines its events next to its public interface:
//   export const crewDisconnected = defineEvent<{ crewId: string }>('crew.disconnected');
// and others subscribe with bus.on(crewDisconnected, (payload) => ...).

export interface EventType<Payload> {
  readonly name: string;
  /** Type-only marker carrying the payload type; never set at runtime. */
  readonly payloadType?: Payload;
}

export function defineEvent<Payload = void>(name: string): EventType<Payload> {
  return { name };
}

export type Listener<Payload> = (payload: Payload) => void;

export interface EventBus {
  /** Subscribe; returns a function that unsubscribes. */
  on<Payload>(type: EventType<Payload>, listener: Listener<Payload>): () => void;
  /** Subscribe for the next event only. */
  once<Payload>(type: EventType<Payload>, listener: Listener<Payload>): () => void;
  emit<Payload>(type: EventType<Payload>, payload: Payload): void;
}

export interface EventBusOptions {
  /**
   * Called when a listener throws. The other listeners still run.
   * Default: rethrow the errors after every listener has run.
   */
  onListenerError?: (error: unknown, eventName: string) => void;
}

export function createEventBus(options: EventBusOptions = {}): EventBus {
  const listeners = new Map<string, Set<Listener<unknown>>>();

  const on = <Payload>(type: EventType<Payload>, listener: Listener<Payload>): (() => void) => {
    let set = listeners.get(type.name);
    if (!set) {
      set = new Set();
      listeners.set(type.name, set);
    }
    set.add(listener as Listener<unknown>);
    return () => {
      set.delete(listener as Listener<unknown>);
    };
  };

  return {
    on,
    once(type, listener) {
      const off = on(type, (payload) => {
        off();
        listener(payload);
      });
      return off;
    },
    emit(type, payload) {
      const set = listeners.get(type.name);
      if (!set) return;
      const errors: unknown[] = [];
      // Copy so listeners can unsubscribe while the event is being delivered
      for (const listener of [...set]) {
        try {
          listener(payload);
        } catch (error) {
          if (options.onListenerError) options.onListenerError(error, type.name);
          else errors.push(error);
        }
      }
      if (errors.length > 0) {
        throw new AggregateError(errors, `Listener error for event "${type.name}"`);
      }
    },
  };
}
