// Events of bus upkeep and shops (M10), client side.
import { defineEvent } from '../core/events.ts';
import type { GarageSection } from './stats.ts';
import type { PartRefusal, PartRequest, PartsShopView } from './parts.ts';

/** The player's vehicle stopped at the garage door (true), or drove away from it (false). */
export const garageDoorChanged = defineEvent<boolean>('upkeep.garageDoorChanged');
/** The player asks to go in (only works at the door). Answered by garageChanged. */
export const garageEnterRequested = defineEvent<Record<string, never>>('upkeep.garageEnter');
/** The player asks to go back to the street. */
export const garageLeaveRequested = defineEvent<Record<string, never>>('upkeep.garageLeave');
/** The player is inside the garage (its level is shown instead of the city), or back outside. */
export const garageChanged = defineEvent<boolean>('upkeep.garageChanged');
/**
 * The local player rides in a bus whose driver is inside the garage: the garage is shown with
 * that bus, without the shop (true); or the city again (false).
 */
export const garageWatched = defineEvent<boolean>('upkeep.garageWatched');
/** The garage shows this section: the camera moves to that side of the vehicle. */
export const garageSectionShown = defineEvent<GarageSection>('upkeep.garageSectionShown');
/** The player drags to look around the vehicle. Unit: CSS pixels. */
export const garageLook = defineEvent<{ readonly dx: number; readonly dy: number }>(
  'upkeep.garageLook',
);

/** The parts shop changed (a part bought, fitted or removed, or the player's money). */
export const partsShopChanged = defineEvent<PartsShopView>('upkeep.partsShopChanged');
/** The player asks to buy, fit or remove a part (the garage panel). */
export const partRequested = defineEvent<PartRequest>('upkeep.partRequested');
/** A request was refused. */
export const partRefused = defineEvent<{ readonly reason: PartRefusal }>('upkeep.partRefused');
