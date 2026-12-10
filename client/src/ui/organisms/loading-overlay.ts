// Organism: loading screen with progress, hidden once the player's vehicle is on the road.
import { vehicleSpawned, type EventBus, type Translator } from '@taxibe/shared';
import type { AssetLoader } from '../../core/index.ts';
import { el } from '../atoms/element.ts';

export interface LoadingOverlay {
  readonly element: HTMLElement;
  dispose(): void;
}

export function createLoadingOverlay(
  assets: AssetLoader,
  events: EventBus,
  i18n: Translator,
): LoadingOverlay {
  const element = el('div', 'loading-overlay');
  const label = el('div', 'loading-overlay__label', i18n.t('ui.loading', { percent: 0 }));
  element.append(label);
  const offProgress = assets.onProgress(({ loaded, total }) => {
    const percent = total === 0 ? 0 : Math.round((loaded / total) * 100);
    label.textContent = i18n.t('ui.loading', { percent });
  });
  const offSpawned = events.on(vehicleSpawned, () => {
    element.hidden = true;
  });
  return {
    element,
    dispose() {
      offProgress();
      offSpawned();
    },
  };
}
