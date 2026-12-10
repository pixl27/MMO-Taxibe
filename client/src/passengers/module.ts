// Passengers (M7, client part): when a generated city opens, runs the bus route there: stop
// signs, people waiting, getting on and off, and the free / working status of the bus.
import { cityConfig, cityOpened, passengersConfig } from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { renderWorld } from '../render/index.ts';
import { createBusRun, type BusRun } from './organisms/bus-run.ts';

let run: BusRun | undefined;
let offCity: (() => void) | undefined;

export default defineClientModule({
  id: 'passengers',
  dependsOn: ['render'],
  init(context) {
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
  },
  dispose() {
    offCity?.();
    run?.dispose();
    run = undefined;
  },
});
