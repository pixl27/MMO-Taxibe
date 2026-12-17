// Receveur (M30), client part: adds the receveur role to the start box (crewRoleRegistered), and
// plays it once seated in a bus: first-person walking inside the bus, the outside camera, and
// every receveur drawn in their bus. Fare collection by hand comes next (M8 step 4).
// Removing this module (and its shared and server parts) leaves a drivers-only game.
import {
  crewRoleRegistered,
  drivingConfig,
  passengersConfig,
  RECEVEUR,
  receveurConfig,
} from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { renderWorld } from '../render/index.ts';
import { createReceveurPlay } from './templates/receveur-play.ts';

let play: { dispose(): void } | undefined;

export default defineClientModule({
  id: 'receveur',
  dependsOn: ['crew', 'render', 'networking', 'passengers'],
  init(context) {
    context.events.emit(crewRoleRegistered, RECEVEUR);
    play = createReceveurPlay({
      render: renderWorld(),
      events: context.events,
      receveur: context.config.get(receveurConfig),
      driving: context.config.get(drivingConfig),
      i18n: context.i18n,
      people: context.config.get(passengersConfig).people,
    });
  },
  dispose() {
    play?.dispose();
    play = undefined;
  },
});
