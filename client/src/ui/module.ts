// UI (M13): HTML/CSS overlays on top of the game view. For now: the driving HUD, touch controls,
// keyboard help and the loading screen.
import { uiConfig } from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { mountDrivingHud } from './templates/driving-hud.ts';
import './ui.css';

let unmount: (() => void) | undefined;

export default defineClientModule({
  id: 'ui',
  init(context) {
    unmount = mountDrivingHud({
      root: context.root,
      events: context.events,
      i18n: context.i18n,
      assets: context.assets,
      cfg: context.config.get(uiConfig),
      touch: window.matchMedia('(pointer: coarse)').matches,
    });
  },
  dispose() {
    unmount?.();
    unmount = undefined;
  },
});
