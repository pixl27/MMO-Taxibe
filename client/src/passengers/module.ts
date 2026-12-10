// Passengers (M7, client part): when a generated city opens, runs the bus route there: stop
// signs, people waiting, getting on and off, and the free / working status of the bus. Also
// reports the passengers the server syncs into the world room (passengersRendered).
import { cityConfig, cityOpened, passengersConfig } from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { renderWorld } from '../render/index.ts';
import { createBusRun, type BusRun } from './organisms/bus-run.ts';
import { createSyncedPassengers, type SyncedPassengers } from './organisms/synced-passengers.ts';

let run: BusRun | undefined;
let offCity: (() => void) | undefined;
let synced: SyncedPassengers | undefined;

export default defineClientModule({
  id: 'passengers',
  dependsOn: ['render', 'networking'],
  init(context) {
    synced = createSyncedPassengers(context.events);
    const cfg = context.config.get(passengersConfig);
    const groundY = context.config.get(cityConfig).testCity.sidewalkHeight;
    offCity = context.events.on(cityOpened, ({ layout }) => {
      run?.dispose();
      run = createBusRun({
        route: layout.route,
        cfg,
        groundY,
        roadY: 0, // generateGridCity puts the road surface at y = 0
        scene: renderWorld().scene,
        events: context.events,
      });
    });
  },
  fixedUpdate(stepSeconds) {
    run?.fixedUpdate(stepSeconds);
  },
  frame(frameSeconds) {
    run?.frame(frameSeconds);
    synced?.frame();
  },
  dispose() {
    offCity?.();
    synced?.dispose();
    synced = undefined;
    run?.dispose();
    run = undefined;
  },
});
