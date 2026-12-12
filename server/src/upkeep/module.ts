// Bus upkeep and shops (M10), server part: the parts shop at the garage. Payments go through the
// economy (purchaseRequested).
import { cityConfig, generateGridCity, type CarSetup, type VehicleSpec } from '@taxibe/shared';
import { loadModuleData } from '@taxibe/shared/node';
import { defineServerModule } from '../core/index.ts';
import { worldFeatureRegistered } from '../networking/index.ts';
import { createUpkeepFeature } from './world-feature.ts';

export default defineServerModule({
  id: 'upkeep',
  dependsOn: ['networking', 'economy'],
  async init(context) {
    const city = context.config.get(cityConfig).testCity;
    const vehicle = (await loadModuleData('vehicles')).get(city.vehicleId) as
      VehicleSpec | undefined;
    if (!vehicle) throw new Error(`city.json testCity.vehicleId "${city.vehicleId}" is unknown`);
    const setup = (await loadModuleData('upkeep')).get(vehicle.id) as CarSetup | undefined;
    if (!setup) {
      context.logger.warn(`No parts for "${vehicle.id}" (shared/data/upkeep/): shop closed`);
      return;
    }
    context.events.emit(
      worldFeatureRegistered,
      createUpkeepFeature({
        events: context.events,
        vehicle,
        setup,
        garage: {
          door: generateGridCity(city).places.garage.door,
          radius: city.doors.enterRadius,
        },
      }),
    );
  },
});
