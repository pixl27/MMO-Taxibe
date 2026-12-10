// Passengers (M7), server part: loads the line data and adds passengers to the world room.
import {
  linesConfig,
  linesFromFiles,
  passengersConfig,
  routePath,
  type RoutePath,
} from '@taxibe/shared';
import { loadModuleData } from '@taxibe/shared/node';
import { defineServerModule } from '../core/index.ts';
import { worldFeatureRegistered } from '../networking/index.ts';
import { createPassengersFeature } from './world-feature.ts';

export default defineServerModule({
  id: 'passengers',
  dependsOn: ['networking'],
  async init(context) {
    const config = context.config.get(passengersConfig).npcs;
    const origin = context.config.get(linesConfig).worldOrigin;
    const lines = linesFromFiles(await loadModuleData('lines'));
    const routes = new Map<string, RoutePath>();
    for (const family of lines.families) {
      for (const variant of family.variants) routes.set(variant.id, routePath(variant, origin));
    }
    if (!routes.has(config.standInBus.variantId)) {
      throw new Error(
        `passengers.json npcs.standInBus.variantId "${config.standInBus.variantId}" is not a line variant`,
      );
    }
    // MVP: passengers appear only on the variant the stand-in buses serve
    const served = new Map([
      [config.standInBus.variantId, routes.get(config.standInBus.variantId)!],
    ]);
    context.events.emit(
      worldFeatureRegistered,
      createPassengersFeature({ config, routes: served, events: context.events }),
    );
    context.logger.info(`Passengers on ${[...served.keys()].join(', ')}`);
  },
});
