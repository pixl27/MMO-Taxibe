// Events of the receveur (M30).
import { defineEvent } from '../core/events.ts';
import type { CollectRefusal } from './collect.ts';

// Server

/** A receveur collected a rider's fare by hand (checked by the server). */
export const fareCollected = defineEvent<{
  readonly roomId: string;
  readonly busId: string;
  readonly passengerId: string;
  readonly sessionId: string;
}>('receveur.fareCollected');

// Client

/** A collection the local receveur tried was refused by the server. */
export const fareCollectRefused = defineEvent<{
  readonly passengerId: string;
  readonly reason: CollectRefusal;
}>('receveur.fareCollectRefused');
