// Liveries (M19), server part: syncs the skin each driver's vehicle wears (world-feature.ts).
// Removing this module leaves every vehicle in its stock look for other players.
import { loadModuleData } from '@taxibe/shared/node';
import { defineServerModule } from '../core/index.ts';
import { worldFeatureRegistered } from '../networking/index.ts';
import { createLiveryFeature } from './world-feature.ts';

export default defineServerModule({
  id: 'livery',
  dependsOn: ['networking'],
  async init(context) {
    const skins = await loadModuleData('livery');
    context.events.emit(
      worldFeatureRegistered,
      createLiveryFeature({ knownSkin: (id) => skins.has(id) }),
    );
  },
});
