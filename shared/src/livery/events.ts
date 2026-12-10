// Events of liveries: the garage (UI) asks for the skins and picks one; the livery module
// answers and paints the vehicle.
import { defineEvent } from '../core/events.ts';

/** What the garage shows of a skin. */
export interface SkinSummary {
  readonly id: string;
  /** Translation key of the skin name. */
  readonly nameKey: string;
  /** Main colors, for the swatch: [paint, paint2] as sRGB "#rrggbb". */
  readonly swatch: readonly [string, string];
}

/** The garage opened: send the skins. */
export const garageOpened = defineEvent('livery.garageOpened');

/** The skins the player can pick, and the one on the vehicle. */
export const skinsOffered = defineEvent<{ skins: readonly SkinSummary[]; selected: string }>(
  'livery.skinsOffered',
);

/** The player picked a skin. */
export const skinSelectRequested = defineEvent<{ id: string }>('livery.skinSelectRequested');

/** A skin is now on the vehicle. */
export const skinApplied = defineEvent<{ id: string }>('livery.skinApplied');
