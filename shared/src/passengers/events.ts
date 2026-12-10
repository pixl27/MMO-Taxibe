// Events of passengers and runs, so the UI shows the run without importing the module.
import { defineEvent } from '../core/events.ts';
import type { RunView } from './run.ts';

/** The crew asked to accept the route (button or key); applied only at the terminus. */
export const runAcceptRequested = defineEvent('passengers.acceptRequested');

/** The run changed: status, offer at the terminus, next stop, riders. */
export const runChanged = defineEvent<RunView>('passengers.runChanged');
