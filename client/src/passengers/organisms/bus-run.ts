// Organism: the player's bus run on a city route. Runs the shared run rules (shared/passengers)
// on the bus position from telemetry, draws the stop signs and the people, and tells the UI
// what changed. Free roam until a route is assigned (runAssigned, from a cooperative mission):
// then the guide shows the way, the run starts when the bus stops at the terminus, and each
// finished loop is reported (runFinished); the target stop is the objective (minimap). Unassigned, the run and its people are dropped.
// Online, the people are the server's (server-crowd.ts): the run then spawns none of its own
// (waitingPerStop [0, 0]) and the panel shows the server's riders (setServerLoad).
// shortcut: the client still decides free / working on its own; move it to the server with
// crews (M8, rule 16).
// shortcut: the test city has one route, driven for every assigned variant; map variants to
// their own routes once the city has several (route editor, M21).
import type { Scene } from 'three';
import {
  acceptRun,
  canAccept,
  createRunState,
  objectiveChanged,
  runAssigned,
  runChanged,
  runFinished,
  runView,
  stepRun,
  stopOfVisit,
  vehicleTelemetry,
  type BusSample,
  type CityRoute,
  type EventBus,
  type PassengersConfig,
  type RunEvent,
} from '@taxibe/shared';
import { createCrowd } from './crowd.ts';
import { createGuide } from './guide.ts';
import { createStopSigns } from './stop-signs.ts';

export interface BusRunOptions {
  readonly route: CityRoute;
  readonly cfg: PassengersConfig;
  /** Sidewalk height, where signs and people stand. Unit: meters. */
  readonly groundY: number;
  /** Road surface height, where the stop circle lies. Unit: meters. */
  readonly roadY: number;
  readonly scene: Scene;
  readonly events: EventBus;
  /** Starts with this route assigned (kept across a reconnect). */
  readonly assigned: boolean;
}

/** Who rides this player's bus, from the server. */
export interface ServerLoad {
  readonly riders: number;
  readonly busCap: number;
}

export interface BusRun {
  /** Online: show the server's riders instead of the run's own (undefined when offline). */
  setServerLoad(load: ServerLoad | undefined): void;
  fixedUpdate(stepSeconds: number): void;
  frame(frameSeconds: number): void;
  dispose(): void;
}

export function createBusRun(o: BusRunOptions): BusRun {
  const { route, cfg, events } = o;
  const run = cfg.run;
  const state = createRunState();
  const signs = createStopSigns(route.stops, cfg.visuals, o.groundY, o.scene);
  // People of one run and those still standing where they got off from the run before
  const maxPeople = 2 * route.stops.length * run.waitingPerStop[1];
  const crowd = createCrowd(route.stops, cfg.visuals, o.groundY, maxPeople, o.scene);

  const guide = createGuide(route, cfg, o.roadY, o.scene);
  let assigned = o.assigned;
  /** Stop shown as the objective (-1: none). */
  let objective = -1;

  let bus: BusSample | undefined;
  // Telemetry comes right after the vehicle is placed for the frame: the arrow follows without lag
  const offTelemetry = events.on(vehicleTelemetry, ({ position, speedKmh }) => {
    bus = { position: [position[0], position[2]], speedKmh };
    if (!assigned) return;
    // Free: to the terminus to start; working: the next stop of the run
    const target = state.status === 'working' ? stopOfVisit(route, state.nextVisit) : 0;
    guide.update(target, position);
    if (target === objective) return;
    objective = target;
    events.emit(objectiveChanged, { position: route.stops[target]!.position });
  });

  const showWaiting = (): void =>
    crowd.setWaiting(
      state.waiting.map((passenger) => ({ passenger, stop: stopOfVisit(route, passenger.from) })),
    );

  const apply = (list: readonly RunEvent[]): void => {
    let waitingChanged = false;
    for (const e of list) {
      if (e.type === 'alighted') crowd.addAlighted(e.passenger, stopOfVisit(route, e.visit));
      else if (e.type === 'finished') events.emit(runFinished, { delivered: e.delivered });
      else waitingChanged = true;
    }
    if (waitingChanged) showWaiting();
  };

  let shown = '';
  const offAssigned = events.on(runAssigned, (assignment) => {
    assigned = assignment !== null;
    if (assigned) return;
    // Back to free roam: the run is dropped, with its people
    Object.assign(state, { ...createRunState(), runs: state.runs });
    showWaiting();
    guide.hide();
    shown = '';
    objective = -1;
    events.emit(objectiveChanged, null);
  });

  let serverLoad: ServerLoad | undefined;
  return {
    setServerLoad(load) {
      serverLoad = load;
    },
    fixedUpdate(stepSeconds) {
      if (!bus || !assigned) return;
      if (canAccept(state, route, bus, run)) apply(acceptRun(state, route, run));
      apply(stepRun(state, route, bus, stepSeconds, run));
      if (!assigned) return; // the last loop of the mission just ended
      const view = { ...runView(state, route, run), ...serverLoad };
      const key = JSON.stringify(view);
      if (key === shown) return; // tell the UI only when something changed
      shown = key;
      events.emit(runChanged, view);
    },
    frame(frameSeconds) {
      crowd.update(frameSeconds);
    },
    dispose() {
      offAssigned();
      offTelemetry();
      crowd.dispose();
      guide.dispose();
      signs.dispose();
    },
  };
}
