// Driving (M4), server part: players drive real vans in the world room. Builds the same seeded
// test city as the client, loads the vehicle data, and registers the van movement with
// Networking, which then runs it every server step.
import {
  cityConfig,
  drivingConfig,
  generateGridCity,
  serverDrivingConfig,
  type VehicleSpec,
} from '@taxibe/shared';
import { loadModuleData } from '@taxibe/shared/node';
import { initPhysics } from '@taxibe/shared/physics';
import { defineServerModule } from '../core/index.ts';
import { worldFeatureRegistered, worldMovementRegistered } from '../networking/index.ts';
import { createTravelFeature } from './travel-feature.ts';
import { vanMovement } from './van-movement.ts';

export default defineServerModule({
  id: 'driving',
  dependsOn: ['networking'],
  async init(context) {
    const city = context.config.get(cityConfig).testCity;
    const specs = [...(await loadModuleData('vehicles')).values()] as VehicleSpec[];
    const spec = specs.find((s) => s.id === city.vehicleId);
    if (!spec) throw new Error(`city.json testCity.vehicleId "${city.vehicleId}" is not a vehicle`);
    await initPhysics();
    const layout = generateGridCity(city);
    context.events.emit(
      worldMovementRegistered,
      vanMovement({
        drive: context.config.get(drivingConfig),
        server: context.config.get(serverDrivingConfig),
        spec,
        layout,
        events: context.events,
        groundThickness: city.colliderThickness,
      }),
    );
    context.events.emit(
      worldFeatureRegistered,
      createTravelFeature({ events: context.events, portals: layout.portals, doors: city.doors }),
    );
    context.logger.info(`Players drive the "${spec.id}" in the test city`);
  },
});
