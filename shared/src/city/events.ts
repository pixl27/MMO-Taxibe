// Events of the generated city, so other modules (passengers) use its layout without
// rebuilding it.
import { defineEvent } from '../core/events.ts';
import type { CityLayout } from './grid-city.ts';
import type { CityPortal } from './speed-road.ts';

/** A generated city was opened as the driving level. */
export const cityOpened = defineEvent<{ layout: CityLayout }>('city.opened');

/** Client: the player's vehicle stopped in a circle that leads there, or left it (undefined). */
export const travelOffered = defineEvent<{ readonly to: CityPortal['to'] | undefined }>(
  'city.travelOffered',
);
/** Client: the player accepts the trip offered. */
export const travelRequested = defineEvent<Record<string, never>>('city.travelRequested');
/** Client to server: take me through the circle with this id (the payload). */
export const TRAVEL_MESSAGE = 'driving.travel';
