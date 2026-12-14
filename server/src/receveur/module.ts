// Receveur (M30), server part: adds the receveur role to crews, and keeps where each receveur
// stands in their bus and checks fare collection (world-feature.ts). Removing this module leaves a
// drivers-only game.
import { crewRoleRegistered, RECEVEUR, receveurConfig, type VehicleInterior } from '@taxibe/shared';
import { loadModuleData } from '@taxibe/shared/node';
import { defineServerModule, type ServerModule } from '../core/index.ts';
import { worldFeatureRegistered } from '../networking/index.ts';
import { createReceveurFeature } from './world-feature.ts';

export interface ReceveurModuleOptions {
  /**
   * Interiors to use instead of shared/data/vehicle-interiors/ (tests: a fixed layout, so the
   * rules are tested apart from the real data, which the bus interior editor changes).
   */
  readonly interiors?: readonly VehicleInterior[];
}

/** A fresh receveur module. The game uses the default export; tests make their own. */
export function createReceveurModule(options: ReceveurModuleOptions = {}): ServerModule {
  return defineServerModule({
    id: 'receveur',
    dependsOn: ['crew'],
    async init(context) {
      const list =
        options.interiors ??
        ([...(await loadModuleData('vehicle-interiors')).values()] as VehicleInterior[]);
      const interiors = new Map(list.map((interior) => [interior.vehicleId, interior] as const));
      context.events.emit(crewRoleRegistered, RECEVEUR);
      context.events.emit(
        worldFeatureRegistered,
        createReceveurFeature({
          config: context.config.get(receveurConfig),
          interiors,
          events: context.events,
        }),
      );
    },
  });
}

export default createReceveurModule();
