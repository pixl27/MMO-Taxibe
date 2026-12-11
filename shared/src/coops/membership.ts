// Rules of cooperative membership and missions (M17), pure so the server can run the same code
// later. A player belongs to at most one cooperative and holds at most one mission, taken from
// that cooperative. Each finished loop of the run counts toward it; the last one completes it.
import type { Cooperative, Mission } from './data.schema.ts';
import type { CoopHouseView, MissionView } from './events.ts';

export interface CoopState {
  /** Cooperative id, or null while the player belongs to none. */
  memberOf: string | null;
  mission: { readonly id: string; loopsDone: number } | null;
}

export const createCoopState = (memberOf: string | null = null): CoopState => ({
  memberOf,
  mission: null,
});

const coopOf = (coops: readonly Cooperative[], id: string | null): Cooperative | undefined =>
  coops.find((c) => c.id === id);

/** The mission the player holds, if any. */
export const activeMission = (
  state: CoopState,
  coops: readonly Cooperative[],
): Mission | undefined =>
  coopOf(coops, state.memberOf)?.missions.find((m) => m.id === state.mission?.id);

/** Joins a cooperative; refused while in one already. */
export function joinCoop(state: CoopState, coops: readonly Cooperative[], coopId: string): boolean {
  if (state.memberOf !== null || !coopOf(coops, coopId)) return false;
  state.memberOf = coopId;
  return true;
}

/** Leaves the cooperative, dropping its mission. */
export function leaveCoop(state: CoopState): void {
  state.memberOf = null;
  state.mission = null;
}

/** Takes a mission of the player's cooperative; refused while holding one. */
export function takeMission(
  state: CoopState,
  coops: readonly Cooperative[],
  missionId: string,
): Mission | undefined {
  if (state.mission) return undefined;
  const mission = coopOf(coops, state.memberOf)?.missions.find((m) => m.id === missionId);
  if (mission) state.mission = { id: mission.id, loopsDone: 0 };
  return mission;
}

export function cancelMission(state: CoopState): void {
  state.mission = null;
}

/** A loop of the route is finished: counts it, and ends the mission after the last one. */
export function finishLoop(
  state: CoopState,
  coops: readonly Cooperative[],
): 'none' | 'progress' | 'completed' {
  const mission = activeMission(state, coops);
  if (!mission || !state.mission) return 'none';
  state.mission.loopsDone++;
  if (state.mission.loopsDone < mission.loops) return 'progress';
  state.mission = null;
  return 'completed';
}

/** What the cooperative house shows for this state. */
export function coopHouseView(state: CoopState, coops: readonly Cooperative[]): CoopHouseView {
  return {
    coops: coops.map(({ id, nameKey }) => ({ id, nameKey })),
    memberOf: state.memberOf,
    missions: (coopOf(coops, state.memberOf)?.missions ?? []).map(
      ({ id, titleKey, textKey, loops }) => ({ id, titleKey, textKey, loops }),
    ),
    activeMission: state.mission?.id ?? null,
  };
}

/** The mission card: the mission held and its progress, or null. */
export function missionView(state: CoopState, coops: readonly Cooperative[]): MissionView | null {
  const mission = activeMission(state, coops);
  if (!mission || !state.mission) return null;
  const { id, titleKey, textKey, loops } = mission;
  return { id, titleKey, textKey, loops, loopsDone: state.mission.loopsDone, completed: false };
}
