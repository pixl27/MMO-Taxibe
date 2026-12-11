// Cooperatives (M17, client part): the cooperative house of the generated city (a city place).
// Stopping in the circle at its door opens the house (coopHouseChanged): join or leave a cooperative, take or
// cancel one of its missions. A mission assigns its line to the bus run (runAssigned): the guide
// then shows the way and each finished loop counts; after the last one the bus is back in free
// roam. The rules are shared (shared/coops/membership.ts).
// shortcut: membership lives in this browser and missions are checked by the client; move both
// to the server with accounts and crews (rule 16).
import {
  activeMission,
  cancelMission,
  cityConfig,
  cityOpened,
  coopHouseChanged,
  coopHouseView,
  coopJoinRequested,
  coopLeaveRequested,
  coopsConfig,
  createCoopState,
  createDoorWatch,
  finishLoop,
  joinCoop,
  leaveCoop,
  missionCancelRequested,
  missionChanged,
  missionTakeRequested,
  missionView,
  runAssigned,
  runFinished,
  takeMission,
  vehicleTelemetry,
  type DoorWatch,
} from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { COOPS } from './atoms/coop-data.ts';

const offs: (() => void)[] = [];

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage blocked (private mode): no cooperative yet
  }
}

function store(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // storage blocked: the membership lasts until the page closes
  }
}

export default defineClientModule({
  id: 'coops',
  init(context) {
    const { events } = context;
    const cfg = context.config.get(coopsConfig);
    const memberOf = stored(cfg.storageKey);
    const state = createCoopState(COOPS.some((c) => c.id === memberOf) ? memberOf : null);
    const doors = context.config.get(cityConfig).testCity.doors;

    let door: DoorWatch | undefined;
    const showHouse = (): void => {
      if (door?.inside) events.emit(coopHouseChanged, coopHouseView(state, COOPS));
    };
    /** Membership or mission changed: save, and tell the house, the card and the run. */
    const changed = (): void => {
      store(cfg.storageKey, state.memberOf);
      showHouse();
      events.emit(missionChanged, missionView(state, COOPS));
      const mission = activeMission(state, COOPS);
      events.emit(runAssigned, mission ? { variantId: mission.variantId } : null);
    };

    offs.push(
      events.on(cityOpened, ({ layout }) => {
        door = createDoorWatch(layout.places.coopHouse.door, doors);
      }),
      events.on(vehicleTelemetry, ({ position, speedKmh }) => {
        const change = door?.update(position, speedKmh);
        if (change === 'entered') showHouse();
        if (change === 'left') events.emit(coopHouseChanged, null);
      }),
      events.on(coopJoinRequested, ({ coopId }) => {
        if (joinCoop(state, COOPS, coopId)) changed();
      }),
      events.on(coopLeaveRequested, () => {
        leaveCoop(state);
        changed();
      }),
      events.on(missionTakeRequested, ({ missionId }) => {
        if (takeMission(state, COOPS, missionId)) changed();
      }),
      events.on(missionCancelRequested, () => {
        cancelMission(state);
        changed();
      }),
      events.on(runFinished, () => {
        const mission = activeMission(state, COOPS);
        const result = finishLoop(state, COOPS);
        if (result === 'progress') events.emit(missionChanged, missionView(state, COOPS));
        if (result !== 'completed' || !mission) return;
        const { id, titleKey, textKey, loops } = mission;
        // The card keeps showing the mission as done until the next one
        events.emit(missionChanged, {
          id,
          titleKey,
          textKey,
          loops,
          loopsDone: loops,
          completed: true,
        });
        events.emit(runAssigned, null);
        showHouse();
      }),
    );
  },
  dispose() {
    for (const off of offs.splice(0)) off();
  },
});
