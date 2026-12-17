// Traffic sandbox (M11): prints the signs of the test city as a map, then drives a scripted bus
// around its route at a few speeds without ever stopping, and prints each offense and the fines.
// Uses the real config values. Run: pnpm --filter @taxibe/server sandbox:traffic
import {
  cityConfig,
  configId,
  createOffenseWatch,
  generateGridCity,
  generateTrafficSigns,
  stepLights,
  trafficConfig,
  trafficServerConfig,
  type CityConfig,
  type LightState,
  type TrafficConfig,
  type TrafficServerConfig,
} from '@taxibe/shared';
import { loadConfig } from '@taxibe/shared/node';

// Sandbox scenario (developer script, not game values)
const SPEEDS_KMH = [30, 50, 70];
const STEP_SECONDS = 0.05;
const KMH_PER_MS = 3.6;

const values = await loadConfig();
const city = (values.get(configId(cityConfig.side, cityConfig.domain)) as CityConfig).testCity;
const cfg = values.get(configId(trafficConfig.side, trafficConfig.domain)) as TrafficConfig;
const { fineAriary } = values.get(
  configId(trafficServerConfig.side, trafficServerConfig.domain),
) as TrafficServerConfig;
const layout = generateGridCity(city);
const signs = generateTrafficSigns(layout.streets, city.seed, cfg);

console.log('Crossings (+X to the right, +Z down): L lights, - or | the street that stops');
layout.streets.zs.forEach((_, j) =>
  console.log(
    signs.junctions
      .map((column) => {
        const { control, axis } = column[j]!;
        return control === 'light' ? 'L' : control === 'none' ? '.' : axis === 'x' ? '-' : '|';
      })
      .join('  '),
  ),
);
console.log(`${signs.approaches.length} signed ways in, ${signs.speedSigns.length} speed signs`);

const { path } = layout.route;
for (const kmh of SPEEDS_KMH) {
  const watch = createOffenseWatch(signs, cfg);
  const lights: LightState = { phase: 0, elapsed: 0 };
  const speed = kmh / KMH_PER_MS;
  let total = 0;
  let seconds = 0;
  console.log(`\nOne loop at ${kmh} km/h without stopping:`);
  path.forEach(([x0, z0], k) => {
    const [x1, z1] = path[(k + 1) % path.length]!;
    const length = Math.hypot(x1 - x0, z1 - z0);
    const [dx, dz] = [(x1 - x0) / length, (z1 - z0) / length];
    for (let at = 0; at < length; at += speed * STEP_SECONDS) {
      seconds += STEP_SECONDS;
      stepLights(lights, STEP_SECONDS, cfg.lights);
      const motion = { x: x0 + dx * at, z: z0 + dz * at, vx: dx * speed, vz: dz * speed };
      for (const offense of watch.step(STEP_SECONDS, motion, lights)) {
        total += fineAriary[offense];
        console.log(`  ${seconds.toFixed(1)} s  ${offense}  ${fineAriary[offense]} Ar`);
      }
    }
  });
  console.log(`  ${seconds.toFixed(0)} s, fines ${total} Ar`);
}
