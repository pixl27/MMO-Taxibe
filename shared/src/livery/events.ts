// Events of liveries: at the garage (a city place) the livery module offers the skins, the UI
// picks one, and the livery module paints the vehicle. Other players' vehicles are painted in the
// skin the server syncs for them.
import { defineEvent } from '../core/events.ts';

/** What the garage shows of a skin. */
export interface SkinSummary {
  readonly id: string;
  /** Translation key of the skin name. */
  readonly nameKey: string;
  /** Main colors, for the swatch: [paint, paint2] as sRGB "#rrggbb". */
  readonly swatch: readonly [string, string];
}

/** The skins the player can pick, and the one on the vehicle. */
export const skinsOffered = defineEvent<{ skins: readonly SkinSummary[]; selected: string }>(
  'livery.skinsOffered',
);

/** The player picked a skin. */
export const skinSelectRequested = defineEvent<{ id: string }>('livery.skinSelectRequested');

/** A skin is now on the vehicle. */
export const skinApplied = defineEvent<{ id: string }>('livery.skinApplied');

/** Another player's vehicle (by its driver's session id) now wears this skin. */
export const otherSkinApplied = defineEvent<{ sessionId: string; id: string }>(
  'livery.otherSkinApplied',
);
