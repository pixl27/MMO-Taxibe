// Receveur (M30), server part: adds the receveur role to crews. First-person movement and fare
// collection come next (M8 steps 3 and 4). Removing this module leaves a drivers-only game.
import { crewRoleRegistered, RECEVEUR } from '@taxibe/shared';
import { defineServerModule } from '../core/index.ts';

export default defineServerModule({
  id: 'receveur',
  dependsOn: ['crew'],
  init(context) {
    context.events.emit(crewRoleRegistered, RECEVEUR);
  },
});
