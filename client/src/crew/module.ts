// Crews (M8), client part: the roles offered in the start box (the driver plus roles other modules
// register, e.g. the receveur, M30), and the local player's place in a bus. Draws nothing: the UI
// shows the role choice (crewRoles()) and the bus list (seatChoicesChanged).
import { crewRoleRegistered } from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { createRoleRegistry } from './atoms/role-registry.ts';
import { setRoleRegistry } from './index.ts';
import { createSyncedCrew, type SyncedCrew } from './organisms/synced-crew.ts';

let synced: SyncedCrew | undefined;
let offRoles: (() => void) | undefined;

export default defineClientModule({
  id: 'crew',
  dependsOn: ['networking'],
  init(context) {
    const roles = createRoleRegistry();
    setRoleRegistry(roles);
    offRoles = context.events.on(crewRoleRegistered, (role) => roles.add(role));
    synced = createSyncedCrew(context.events);
  },
  frame() {
    synced?.frame();
  },
  dispose() {
    offRoles?.();
    setRoleRegistry(undefined);
    synced?.dispose();
    synced = undefined;
  },
});
