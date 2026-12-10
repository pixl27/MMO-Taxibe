// Client events of Passengers (M7).
import { defineEvent } from '@taxibe/shared';

export interface WaitingPassengerView {
  id: string;
  variantId: string;
  /** Where they wait (game meters). */
  x: number;
  z: number;
}

/** Who is on board a bus (bus id = player session id, for now). */
export interface BusLoad {
  riders: number;
  /** Riders whose fare is not collected yet (Crews, M8). */
  unpaid: number;
  /** Someone on board asked to get off soon. */
  stopRequested: boolean;
}

/**
 * Emitted once per frame while in a room, after the players (networking's playersRendered).
 * The objects are reused between frames: read them during the event, don't keep them.
 */
export const passengersRendered = defineEvent<{
  readonly waiting: readonly WaitingPassengerView[];
  readonly buses: ReadonlyMap<string, BusLoad>;
}>('passengers.rendered');
