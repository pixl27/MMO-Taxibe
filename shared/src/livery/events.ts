// Events of liveries: at the garage (a city place) the livery module offers the skins, the UI
// picks one, and the livery module paints the vehicle.
import { defineEvent } from '../core/events.ts';

/** What the garage shows of a skin. */
export interface SkinSummary {
  readonly id: string;
  /** Translation key of the skin name. */
  readonly nameKey: string;
  /** Main colors, for the swatch: [paint, paint2] as sRGB "#rrggbb". */
  readonly swatch: readonly [string, string];
}

/** The bus stopped at the garage door (true: open the garage) or drove away (false). */
export const garageDoorChanged = defineEvent<boolean>('livery.garageDoorChanged');

/** The skins the player can pick, and the one on the vehicle. */
export const skinsOffered = defineEvent<{ skins: readonly SkinSummary[]; selected: string }>(
  'livery.skinsOffered',
);

/** The player picked a skin. */
export const skinSelectRequested = defineEvent<{ id: string }>('livery.skinSelectRequested');

/** A skin is now on the vehicle. */
export const skinApplied = defineEvent<{ id: string }>('livery.skinApplied');
