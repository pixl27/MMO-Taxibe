// Events of passengers and runs, so the UI shows the run without importing the module, and of
// the server's passenger NPCs, so Crews (M8) and the economy (M9) build on them.
import { defineEvent } from '../core/events.ts';
import type { RunView } from './run.ts';
import type { AlightReason } from './simulation.ts';

/** The crew asked to accept the route (button or key); applied only at the terminus. */
export const runAcceptRequested = defineEvent('passengers.acceptRequested');

/** The run changed: status, offer at the terminus, next stop, riders. */
export const runChanged = defineEvent<RunView>('passengers.runChanged');

// Server: passenger NPCs in the world room (simulation.ts)

export interface PassengerRef {
  /** Room the passenger is in (each copy of a room has its own passengers). */
  readonly roomId: string;
  readonly passengerId: string;
}

export const passengerBoarded = defineEvent<PassengerRef & { readonly busId: string }>(
  'passengers.boarded',
);
/** A rider asked to get off soon (the bus is near their destination). */
export const passengerStopRequested = defineEvent<PassengerRef & { readonly busId: string }>(
  'passengers.stopRequested',
);
export const passengerAlighted = defineEvent<
  PassengerRef & {
    readonly busId: string;
    readonly paid: boolean;
    readonly reason: AlightReason;
  }
>('passengers.alighted');
export const passengerGaveUp = defineEvent<PassengerRef>('passengers.gaveUp');

/** Command (e.g. from Crews, M8): this rider's fare is collected. */
export const passengerFarePaid = defineEvent<PassengerRef>('passengers.farePaid');
