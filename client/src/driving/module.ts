// Driving (M4, client part): opens the test track and runs the player's vehicle.
// Loading runs in the background so the game loop (and the loading screen) start right away;
// `vehicleSpawned` is sent when the vehicle is on the road.
import { defineClientModule } from '../core/index.ts';
import { renderWorld } from '../render/index.ts';
import { openTestTrack } from './pages/test-track.ts';
import type { DrivingScene } from './templates/driving-scene.ts';

let scene: DrivingScene | undefined;
let disposed = false;

export default defineClientModule({
  id: 'driving',
  dependsOn: ['render'],
  init(context) {
    disposed = false;
    openTestTrack({
      config: context.config,
      assets: context.assets,
      events: context.events,
      render: renderWorld(),
    }).then(
      (opened) => {
        if (disposed) opened.dispose();
        else scene = opened;
      },
      (error: unknown) => context.logger.error('Could not open the test track', error),
    );
  },
  fixedUpdate(stepSeconds) {
    scene?.fixedUpdate(stepSeconds);
  },
  dispose() {
    disposed = true;
    scene?.dispose();
    scene = undefined;
  },
});
