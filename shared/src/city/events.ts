// Events of the generated city, so other modules (passengers) use its layout without
// rebuilding it.
import { defineEvent } from '../core/events.ts';
import type { CityLayout } from './grid-city.ts';

/** A generated city was opened as the driving level. */
export const cityOpened = defineEvent<{ layout: CityLayout }>('city.opened');
