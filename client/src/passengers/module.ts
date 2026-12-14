// Passengers (M7, client part): when a generated city opens, runs the bus route there: stop
// signs, people waiting, getting on and off, and the free / working status of the bus, while a
// route is assigned (runAssigned, from a cooperative mission; free roam otherwise). Also
// reports the passengers the server syncs into the world room (passengersRendered).
// Online, the people are the server's: drawn by the server crowd, and counted on board from the
// room state; the run keeps the status, the guide arrow and the stop circles. Riders are drawn
// inside every bus on their seat or standing place (synced-riders.ts), for every player.
import {
  cityConfig,
  cityOpened,
  connectionStatusChanged,
  interiorCapacity,
  passengersConfig,
  runAssigned,
  type CityLayout,
} from '@taxibe/shared';
import { defineClientModule, type ClientContext } from '../core/index.ts';
import { renderWorld } from '../render/index.ts';
import { vehicleInterior } from './atoms/interiors.ts';
import { passengersRendered } from './events.ts';
import { createBusRun, type BusRun } from './organisms/bus-run.ts';
import { createServerCrowd, type ServerCrowd } from './organisms/server-crowd.ts';
import { createSyncedPassengers, type SyncedPassengers } from './organisms/synced-passengers.ts';
import { createSyncedRiders, type SyncedRiders } from './organisms/synced-riders.ts';

let run: BusRun | undefined;
let crowd: ServerCrowd | undefined;
let synced: SyncedPassengers | undefined;
let riders: SyncedRiders | undefined;
const offs: (() => void)[] = [];

export default defineClientModule({
  id: 'passengers',
  dependsOn: ['render', 'networking'],
  init(context) {
    synced = createSyncedPassengers(context.events);
    const cfg = context.config.get(passengersConfig);
    riders = createSyncedRiders(renderWorld().scene, context.events, cfg.riders);
    const testCity = context.config.get(cityConfig).testCity;
    const groundY = testCity.sidewalkHeight;
    // Online, the server fills a bus up to its interior's places (the van everyone drives)
    const driven = vehicleInterior(testCity.vehicleId);
    const busCap = driven ? interiorCapacity(driven) : cfg.npcs.standInBus.capacity;
    let layout: CityLayout | undefined;
    /** This player's session while in a room: the id of their bus on the server. */
    let sessionId: string | undefined;
    let assigned = false;

    const openRun = (ctx: ClientContext, city: CityLayout): void => {
      run?.dispose();
      const online = sessionId !== undefined;
      run = createBusRun({
        route: city.route,
        // Online the server brings the people, so the run spawns none of its own
        cfg: online ? { ...cfg, run: { ...cfg.run, waitingPerStop: [0, 0] } } : cfg,
        groundY,
        roadY: 0, // generateGridCity puts the road surface at y = 0
        scene: renderWorld().scene,
        events: ctx.events,
        assigned,
      });
    };

    offs.push(
      context.events.on(runAssigned, (assignment) => {
        assigned = assignment !== null;
      }),
      context.events.on(cityOpened, ({ layout: city }) => {
        layout = city;
        crowd?.dispose();
        crowd = createServerCrowd(city.route, cfg, groundY, renderWorld().scene);
        openRun(context, city);
      }),
      context.events.on(connectionStatusChanged, ({ status, sessionId: id }) => {
        const before = sessionId;
        if (status === 'connected' || status === 'reconnected') sessionId = id;
        if (status === 'offline' || status === 'failed') sessionId = undefined;
        if (before === sessionId) return;
        // Joined or left: start the run again, with or without people of its own
        crowd?.update([]);
        if (layout) openRun(context, layout);
      }),
      context.events.on(passengersRendered, ({ waiting, buses }) => {
        if (sessionId === undefined) return;
        crowd?.update(waiting);
        run?.setServerLoad({
          riders: buses.get(sessionId)?.riders ?? 0,
          busCap,
        });
      }),
    );
  },
  fixedUpdate(stepSeconds) {
    run?.fixedUpdate(stepSeconds);
  },
  frame(frameSeconds) {
    run?.frame(frameSeconds);
    synced?.frame();
    riders?.frame();
  },
  dispose() {
    for (const off of offs.splice(0)) off();
    synced?.dispose();
    synced = undefined;
    riders?.dispose();
    riders = undefined;
    crowd?.dispose();
    crowd = undefined;
    run?.dispose();
    run = undefined;
  },
});
