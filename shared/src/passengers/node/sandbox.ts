// Passengers sandbox (M7): a fake bus drives the test city's route and stops at every stop;
// prints who gets on and off where. Run: pnpm --filter @taxibe/shared sandbox:passengers
import type { CityConfig } from '../../city/config.schema.ts';
import { generateGridCity } from '../../city/grid-city.ts';
import { configId } from '../../core/config-reader.ts';
import { loadConfig } from '../../core/node/config-files.ts';
import type { PassengersConfig } from '../config.schema.ts';
import { acceptRun, createRunState, stepRun, stopOfVisit, type RunEvent } from '../run.ts';

const STEP_SECONDS = 0.1;
const DWELL_SECONDS = 30;
const DRIVING_KMH = 30;

const config = await loadConfig();
const city = (config.get(configId('client', 'city')) as CityConfig).testCity;
const cfg = (config.get(configId('client', 'passengers')) as PassengersConfig).run;
const { route } = generateGridCity(city);
const name = (visit: number): string => {
  const stop = stopOfVisit(route, visit);
  return stop === 0 ? 'terminus' : `stop ${stop}`;
};

const state = createRunState();
acceptRun(state, route, cfg);
console.info(`Route ${route.id}: ${route.stops.length} stops, ${state.waiting.length} people`);
for (const p of state.waiting) console.info(`  ${p.id} waits at ${name(p.from)}, to ${name(p.to)}`);

const print = (e: RunEvent): void => {
  if (e.type === 'boarded')
    console.info(`  + ${e.passenger.id} gets on (to ${name(e.passenger.to)})`);
  else if (e.type === 'alighted') console.info(`  - ${e.passenger.id} gets off`);
  else if (e.type === 'missed') console.info(`  ! ${e.passenger.id} missed the bus`);
  else if (e.type === 'finished') console.info(`Run finished: ${e.delivered} passengers dropped`);
};
for (let visit = 0; visit <= route.stops.length; visit++) {
  const stop = route.stops[stopOfVisit(route, visit)]!;
  // Drive between stops (away from the terminus), then stand at the stop
  stepRun(
    state,
    route,
    { position: [Infinity, Infinity], speedKmh: DRIVING_KMH },
    STEP_SECONDS,
    cfg,
  );
  console.info(`At ${name(visit)}:`);
  for (let t = 0; t < DWELL_SECONDS; t += STEP_SECONDS) {
    stepRun(state, route, { position: stop.position, speedKmh: 0 }, STEP_SECONDS, cfg).forEach(
      print,
    );
  }
}
