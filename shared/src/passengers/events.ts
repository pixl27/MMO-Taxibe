// Events of passengers and runs, so the UI shows the run without importing the module, and of
// the server's passenger NPCs, so Crews (M8) and the economy (M9) build on them.
import { defineEvent } from '../core/events.ts';
import type { RunView } from './run.ts';
import type { AlightReason } from './simulation.ts';

/**
 * The crew has a route to drive (a cooperative mission, M17), or none: free roam (null). While
 * assigned, the guide shows the way and the run starts when the bus stops at the terminus.
 */
export const runAssigned = defineEvent<{ readonly variantId: string } | null>(
  'passengers.runAssigned',
);

/** The bus finished a loop of its route, back at the terminus. */
export const runFinished = defineEvent<{ readonly delivered: number }>('passengers.runFinished');

/** The run changed: status, offer at the terminus, next stop, riders. */
export const runChanged = defineEvent<RunView>('passengers.runChanged');

// Server: passenger NPCs in the world room (simulation.ts)

export interface PassengerRef {
  /** Room the passenger is in (each copy of a room has its own passengers). */
  readonly roomId: string;
  readonly passengerId: string;
}

export const passengerBoarded = defineEvent<
  PassengerRef & {
    readonly busId: string;
    /** The line's flat fare the passenger owes. Unit: whole ariary. */
    readonly fare: number;
  }
>('passengers.boarded');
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
export const passengerGaveUp = defineEvent<
  PassengerRef & { readonly reason: 'waitedTooLong' | 'serviceClosed' }
>('passengers.gaveUp');

/** Command (from Crews on boarding, or the receveur by hand): this rider's fare is collected. */
export const passengerFarePaid = defineEvent<PassengerRef>('passengers.farePaid');
/**
 * Command (from Crews, design notes 1.6): every rider gets off this bus now. Those who paid are
 * refunded (passengerRefunded), the others leave without paying.
 */
export const busEmptied = defineEvent<{ readonly roomId: string; readonly busId: string }>(
  'passengers.busEmptied',
);
/** A rider who had paid got their fare back (the bus was emptied): money out of the bus. */
export const passengerRefunded = defineEvent<
  PassengerRef & {
    readonly busId: string;
    /** Unit: whole ariary. */
    readonly fare: number;
  }
>('passengers.refunded');
/** A rider's fare was collected (after passengerFarePaid, once per rider): money for the bus. */
export const passengerPaid = defineEvent<
  PassengerRef & {
    readonly busId: string;
    /** Unit: whole ariary. */
    readonly fare: number;
  }
>('passengers.paid');
