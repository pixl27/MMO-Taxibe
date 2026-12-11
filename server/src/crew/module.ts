// Crews (M8), server part: buses separate from players, the driver, and the roles other modules
// register (crewRoleRegistered, e.g. the receveur, M30). Works with drivers only.
import {
  crewRoleRegistered,
  crewServerConfig,
  DRIVER,
  type CrewRoleDefinition,
} from '@taxibe/shared';
import { defineServerModule } from '../core/index.ts';
import { worldFeatureRegistered } from '../networking/index.ts';
import { createCrewFeature } from './world-feature.ts';

export default defineServerModule({
  id: 'crew',
  dependsOn: ['networking'],
  init(context) {
    const roles = new Map<string, CrewRoleDefinition>([[DRIVER.id, DRIVER]]);
    context.events.on(crewRoleRegistered, (role) => {
      if (roles.has(role.id)) throw new Error(`Crew role "${role.id}" is registered twice`);
      roles.set(role.id, role);
      context.logger.info(`Role "${role.id}" added`);
    });
    context.events.emit(
      worldFeatureRegistered,
      createCrewFeature({
        roles,
        busVehicleId: context.config.get(crewServerConfig).busVehicleId,
        events: context.events,
      }),
    );
  },
});
