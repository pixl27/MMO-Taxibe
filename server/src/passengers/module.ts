// Passengers (M7), server part: loads the line data and the vehicle interiors (a bus's capacity is
// its interior's number of places) and adds passengers to the world room.
import {
  cityConfig,
  dayPhaseChanged,
  generateGridCity,
  linesConfig,
  linesFromFiles,
  passengersConfig,
  routePath,
  routePathFromLoop,
  type RoutePath,
  type VehicleInterior,
} from '@taxibe/shared';
import { loadModuleData } from '@taxibe/shared/node';
import { defineServerModule } from '../core/index.ts';
import { worldFeatureRegistered } from '../networking/index.ts';
import { createCapacityLookup } from './capacity.ts';
import { createPassengersFeature } from './world-feature.ts';

export default defineServerModule({
  id: 'passengers',
  dependsOn: ['networking'],
  async init(context) {
    const config = context.config.get(passengersConfig).npcs;
    // The line the stand-in buses serve: its fare, and its route unless the test city stands in
    const lines = linesFromFiles(await loadModuleData('lines'));
    const variant = lines.families
      .flatMap((family) => family.variants)
      .find((v) => v.id === config.standInBus.variantId);
    if (!variant) {
      throw new Error(
        `passengers.json npcs.standInBus.variantId "${config.standInBus.variantId}" is not a line variant`,
      );
    }
    const served: RoutePath = config.standInBus.testCityRoute
      ? // The 3D game's city: the same seeded layout the client and the driving module build
        routePathFromLoop(generateGridCity(context.config.get(cityConfig).testCity).route)
      : routePath(variant, context.config.get(linesConfig).worldOrigin);
    // Capacity per vehicle type: its interior's places. Without crews, every player drives the
    // test city's vehicle; a vehicle without an interior falls back to the stand-in capacity.
    const drivenVehicle = context.config.get(cityConfig).testCity.vehicleId;
    const capacityOf = createCapacityLookup(
      [...(await loadModuleData('vehicle-interiors')).values()] as VehicleInterior[],
      drivenVehicle,
      config.standInBus.capacity,
    );
    // Night closes service; without a clock module, service never closes
    let serviceOpen = true;
    context.events.on(dayPhaseChanged, ({ phase }) => {
      serviceOpen = phase === 'service';
    });
    // MVP: passengers appear only on the route the stand-in buses serve
    context.events.emit(
      worldFeatureRegistered,
      createPassengersFeature({
        config,
        routes: new Map([[served.variantId, served]]),
        variantId: served.variantId,
        fare: variant.fare,
        capacityOf,
        serviceOpen: () => serviceOpen,
        events: context.events,
      }),
    );
    context.logger.info(
      `Passengers on ${served.variantId}, fare ${variant.fare} Ar, ${capacityOf(undefined)} riders per ${drivenVehicle}`,
    );
  },
});
