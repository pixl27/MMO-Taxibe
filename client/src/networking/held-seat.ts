// The seat this tab holds on the server, kept in per-tab storage (sessionStorage): a reloaded or
// reopened tab (and a page reload during development) can take it back within the server's seat
// hold, instead of joining as a new player. The reconnection token alone proves the seat is
// theirs (rule 16: a name never does). Until accounts (M15), a new tab or another browser can't.
// Stored data is read back as untrusted: anything malformed is ignored.

export interface HeldSeat {
  /** Colyseus reconnection token of the seat. */
  readonly token: string;
  readonly name: string;
  /** The crew choice it joined with, if any. */
  readonly crew?: unknown;
}

export interface HeldSeatStore {
  read(): HeldSeat | undefined;
  save(seat: HeldSeat): void;
  clear(): void;
}

/** The parts of Web Storage this uses (sessionStorage in the browser, a stand-in in tests). */
export type SeatStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function createHeldSeatStore(storage: SeatStorage | undefined, key: string): HeldSeatStore {
  return {
    read() {
      let raw: unknown;
      try {
        raw = JSON.parse(storage?.getItem(key) ?? 'null');
      } catch {
        return undefined;
      }
      if (typeof raw !== 'object' || raw === null) return undefined;
      const { token, name, crew } = raw as Record<string, unknown>;
      if (typeof token !== 'string' || token === '' || typeof name !== 'string') return undefined;
      return crew === undefined ? { token, name } : { token, name, crew };
    },
    save(seat) {
      try {
        storage?.setItem(key, JSON.stringify(seat));
      } catch {
        // Storage full or blocked (private mode): the seat just can't be taken back after a reload
      }
    },
    clear() {
      try {
        storage?.removeItem(key);
      } catch {
        // Nothing to clear
      }
    },
  };
}
