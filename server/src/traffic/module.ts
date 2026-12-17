// Traffic rules (M11), server part: traffic lights, offenses and fines in the world room. Fines
// go through the economy (fineCharged).
import {
  cityConfig,
  generateGridCity,
  generateTrafficSigns,
  trafficConfig,
  trafficServerConfig,
} from '@taxibe/shared';
import { defineServerModule } from '../core/index.ts';
import { worldFeatureRegistered } from '../networking/index.ts';
import { createTrafficFeature } from './world-feature.ts';

export default defineServerModule({
  id: 'traffic',
  dependsOn: ['networking', 'economy'],
  init(context) {
    const city = context.config.get(cityConfig).testCity;
    const config = context.config.get(trafficConfig);
    context.events.emit(
      worldFeatureRegistered,
      createTrafficFeature({
        events: context.events,
        signs: generateTrafficSigns(generateGridCity(city).streets, city.seed, config),
        config,
        fines: context.config.get(trafficServerConfig).fineAriary,
      }),
    );
  },
});
