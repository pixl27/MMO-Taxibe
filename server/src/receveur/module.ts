// Receveur (M30), server part: adds the receveur role to crews, and keeps where each receveur
// stands in their bus (synced, checked: world-feature.ts). Fare collection by hand comes next
// (M8 step 4). Removing this module leaves a drivers-only game.
import { crewRoleRegistered, RECEVEUR, receveurConfig, type VehicleInterior } from '@taxibe/shared';
import { loadModuleData } from '@taxibe/shared/node';
import { defineServerModule } from '../core/index.ts';
import { worldFeatureRegistered } from '../networking/index.ts';
import { createReceveurFeature } from './world-feature.ts';

export default defineServerModule({
  id: 'receveur',
  dependsOn: ['crew'],
  async init(context) {
    const interiors = new Map(
      [...(await loadModuleData('vehicle-interiors')).values()].map((data) => {
        const interior = data as VehicleInterior;
        return [interior.vehicleId, interior] as const;
      }),
    );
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
