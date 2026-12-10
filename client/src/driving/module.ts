// Driving (M4, client part): opens a level (the test city by default, `?level=test-track` for
// the Godot test track) and runs the player's vehicle. Loading runs in the background so the
// game loop (and the loading screen) start right away; `vehicleSpawned` is sent when the
// vehicle is on the road.
import { DRIVING_LEVELS, drivingConfig, type DrivingLevel } from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { renderWorld } from '../render/index.ts';
import type { OpenPage } from './pages/page-context.ts';
import { openTestCity } from './pages/test-city.ts';
import { openTestTrack } from './pages/test-track.ts';
import type { DrivingScene } from './templates/driving-scene.ts';

const PAGES: Record<DrivingLevel, OpenPage> = {
  'test-city': openTestCity,
  'test-track': openTestTrack,
};

const isLevel = (id: string | null): id is DrivingLevel =>
  DRIVING_LEVELS.some((level) => level === id);

let scene: DrivingScene | undefined;
let disposed = false;

export default defineClientModule({
  id: 'driving',
  dependsOn: ['render'],
  init(context) {
    disposed = false;
    const requested = new URLSearchParams(location.search).get('level');
    const level = isLevel(requested) ? requested : context.config.get(drivingConfig).defaultLevel;
    PAGES[level]({
      config: context.config,
      assets: context.assets,
      events: context.events,
      render: renderWorld(),
    }).then(
      (opened) => {
        if (disposed) opened.dispose();
        else scene = opened;
      },
      (error: unknown) => context.logger.error(`Could not open the level "${level}"`, error),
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
