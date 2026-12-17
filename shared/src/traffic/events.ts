// Events of traffic rules (M11). Client side: what the screen shows.
import { defineEvent } from '../core/events.ts';
import type { LightColor } from './lights.ts';
import type { Offense } from './offenses.ts';

/** What the road asks of the local driver now. */
export interface RoadSignalView {
  /** Unit: km/h. */
  readonly limitKmh: number;
  /** Faster than the limit and its tolerance. */
  readonly tooFast: boolean;
  /** The next stop sign or traffic light, when close. */
  readonly ahead?: {
    readonly kind: 'stop' | LightColor;
    /** To the stop line, in steps of 5. Unit: meters. */
    readonly meters: number;
  };
}

/** The signs ahead changed; null when the player doesn't drive in the city. */
export const roadSignalChanged = defineEvent<RoadSignalView | null>('traffic.roadSignalChanged');

/** The player's bus committed an offense. `fineAriary` is 0 offline (there is no money). */
export const offenseFined = defineEvent<OffenseNotice>('traffic.offenseFined');

export interface OffenseNotice {
  readonly offense: Offense;
  /** Unit: whole ariary. */
  readonly fineAriary: number;
}
