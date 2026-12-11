// Organism: the player's bus run on a city route. Runs the shared run rules (shared/passengers)
// on the bus position from telemetry, draws the stop signs and the people, and tells the UI
// what changed. The route is accepted with a key or the UI button (runAcceptRequested).
// Online, the people are the server's (server-crowd.ts): the run then spawns none of its own
// (waitingPerStop [0, 0]) and the panel shows the server's riders (setServerLoad).
// shortcut: the client still decides free / working on its own; move it to the server with
// crews (M8, rule 16).
import type { Scene } from 'three';
import {
  acceptRun,
  canAccept,
  createRunState,
  runAcceptRequested,
  runChanged,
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

  let bus: BusSample | undefined;
  // Telemetry comes right after the vehicle is placed for the frame: the arrow follows without lag
  const offTelemetry = events.on(vehicleTelemetry, ({ position, speedKmh }) => {
    bus = { position: [position[0], position[2]], speedKmh };
    // Free: back to the terminus; working: the next stop of the run
    const target = state.status === 'working' ? stopOfVisit(route, state.nextVisit) : 0;
    guide.update(target, position);
  });

  const apply = (list: readonly RunEvent[]): void => {
    let waitingChanged = false;
    for (const e of list) {
      if (e.type === 'alighted') crowd.addAlighted(e.passenger, stopOfVisit(route, e.visit));
      else waitingChanged = true;
    }
    if (waitingChanged) {
      crowd.setWaiting(
        state.waiting.map((passenger) => ({ passenger, stop: stopOfVisit(route, passenger.from) })),
      );
    }
  };

  const offAccept = events.on(runAcceptRequested, () => {
    if (bus && canAccept(state, route, bus, run)) apply(acceptRun(state, route, run));
  });
  const onKey = (e: KeyboardEvent): void => {
    if (!e.repeat && run.acceptKeys.includes(e.code)) events.emit(runAcceptRequested, undefined);
  };
  window.addEventListener('keydown', onKey);

  let shown = '';
  let serverLoad: ServerLoad | undefined;
  return {
    setServerLoad(load) {
      serverLoad = load;
    },
    fixedUpdate(stepSeconds) {
      if (!bus) return;
      apply(stepRun(state, route, bus, stepSeconds, run));
      const view = { ...runView(state, route, bus, run), ...serverLoad };
      const key = JSON.stringify(view);
      if (key === shown) return; // tell the UI only when something changed
      shown = key;
      events.emit(runChanged, view);
    },
    frame(frameSeconds) {
      crowd.update(frameSeconds);
    },
    dispose() {
      window.removeEventListener('keydown', onKey);
      offAccept();
      offTelemetry();
      crowd.dispose();
      guide.dispose();
      signs.dispose();
    },
  };
}
