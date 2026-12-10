// Events of Passengers (M7), on the server. Crews (M8) and the economy (M9) build on these:
// fare collection marks riders paid, arrivals of unpaid riders are free rides, and so on.
import { defineEvent } from '../core/events.ts';
import type { AlightReason } from './simulation.ts';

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
