// Events of cooperatives (M17): the house panel (UI) shows what the coops module offers and asks
// it to join, leave, take or cancel; the mission card shows the mission held.
import { defineEvent } from '../core/events.ts';

export interface MissionSummary {
  readonly id: string;
  readonly titleKey: string;
  readonly textKey: string;
  readonly loops: number;
}

/** The mission held: its progress, or completed (shown until the next mission). */
export interface MissionView extends MissionSummary {
  readonly loopsDone: number;
  readonly completed: boolean;
}

/** What the cooperative house shows. */
export interface CoopHouseView {
  readonly coops: readonly { readonly id: string; readonly nameKey: string }[];
  /** Cooperative id, or null when the player belongs to none. */
  readonly memberOf: string | null;
  /** Missions of the player's cooperative (empty when in none). */
  readonly missions: readonly MissionSummary[];
  /** Id of the mission held, if any. */
  readonly activeMission: string | null;
}

/** The bus stopped at the cooperative house (the view), changed there, or left (null). */
export const coopHouseChanged = defineEvent<CoopHouseView | null>('coops.houseChanged');

export const coopJoinRequested = defineEvent<{ coopId: string }>('coops.joinRequested');
export const coopLeaveRequested = defineEvent('coops.leaveRequested');
export const missionTakeRequested = defineEvent<{ missionId: string }>('coops.missionTake');
export const missionCancelRequested = defineEvent('coops.missionCancel');

/** The mission held changed (taken, a loop done, completed), or none is held (null). */
export const missionChanged = defineEvent<MissionView | null>('coops.missionChanged');
