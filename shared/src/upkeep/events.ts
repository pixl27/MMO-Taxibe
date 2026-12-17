// Events of bus upkeep and shops (M10), client side.
import { defineEvent } from '../core/events.ts';
import type { ConditionWarning } from './condition.ts';
import type { ServiceRefusal } from './messages.ts';
import type { RepairKind } from './service.ts';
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

/** What the dashboard lights and gauges show of the player's vehicle (a few times per second). */
export interface ConditionView {
  /** 0 empty to 1 full. */
  readonly fuel: number;
  /** 0 new to 1 bald. */
  readonly tyreWear: number;
  /** 0 new to 1 worn out. */
  readonly brakeWear: number;
  /** Unit: °C. */
  readonly engineC: number;
  /** Gauge range of the temperature: normal, light on, power lost. Unit: °C. */
  readonly normalC: number;
  readonly warnC: number;
  readonly limpC: number;
  readonly warnings: readonly ConditionWarning[];
  /** Filling the tank now. Unit: liters, whole ariary. */
  readonly refuel: { readonly liters: number; readonly price: number };
  /** Each repair's price now (0: nothing to repair). Unit: whole ariary. */
  readonly repairs: Readonly<Record<RepairKind, number>>;
  /** Offline: service is free (there is no money). */
  readonly free: boolean;
}

/** The player's vehicle stopped at the fuel station circle (true), or drove away (false). */
export const fuelStationChanged = defineEvent<boolean>('upkeep.fuelStationChanged');
/** The player asks to fill the tank (only works stopped at the station). */
export const refuelRequested = defineEvent<Record<string, never>>('upkeep.refuelRequested');
/** The player asks for a repair (only works in the garage). */
export const repairRequested = defineEvent<{ readonly kind: RepairKind }>('upkeep.repairRequested');
export const serviceRefused = defineEvent<{ readonly reason: ServiceRefusal }>(
  'upkeep.serviceRefused',
);

export const vehicleConditionChanged = defineEvent<ConditionView>('upkeep.conditionChanged');
