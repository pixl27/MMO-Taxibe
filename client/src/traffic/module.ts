// Traffic rules (M11), client part: draws the road signs and traffic lights of the city when it
// opens, and watches what they ask of the player (traffic-watch.ts). The UI shows it.
import { cityConfig, cityOpened, generateTrafficSigns, trafficConfig } from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { renderWorld } from '../render/index.ts';
import { createRoadSigns, type RoadSigns } from './organisms/road-signs.ts';
import { createTrafficWatch, type TrafficWatch } from './organisms/traffic-watch.ts';

let signs: RoadSigns | undefined;
let watch: TrafficWatch | undefined;
let offCity: (() => void) | undefined;

const close = (): void => {
  signs?.dispose();
  watch?.dispose();
  signs = undefined;
  watch = undefined;
};

export default defineClientModule({
  id: 'traffic',
  dependsOn: ['render', 'driving', 'networking'],
  init(context) {
    const cfg = context.config.get(trafficConfig);
    const city = context.config.get(cityConfig).testCity;
    offCity = context.events.on(cityOpened, ({ layout }) => {
      close();
      const placed = generateTrafficSigns(layout.streets, city.seed, cfg);
      signs = createRoadSigns(placed, cfg, city.sidewalkHeight, renderWorld().scene);
      watch = createTrafficWatch(context.events, placed, cfg);
    });
  },
  frame(frameSeconds) {
    if (!watch) return;
    watch.frame(frameSeconds);
    signs?.show(watch.phase);
  },
  dispose() {
    offCity?.();
    offCity = undefined;
    close();
  },
});
