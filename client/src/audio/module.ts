// Audio (M14): plays sounds by id through the manifests in shared/data/audio/ (design-notes 1.12).
// For now: the player's vehicle (engine, turbo, tyres, road, hits), all generated procedurally.
import { audioConfig } from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { createAudioContext } from './atoms/audio-context.ts';
import { allSounds } from './atoms/manifests.ts';
import { createSoundBank } from './molecules/sound-bank.ts';
import { createVehicleAudio } from './organisms/vehicle-audio.ts';

let stop: (() => void) | undefined;

export default defineClientModule({
  id: 'audio',
  init(context) {
    const cfg = context.config.get(audioConfig);
    const audio = createAudioContext();
    const stopVehicle = createVehicleAudio({
      context: audio,
      output: audio.destination,
      bank: createSoundBank(audio, allSounds, cfg),
      events: context.events,
      cfg,
      rng: context.rng,
      onError: (error) => context.logger.error('Sound failed', error),
    });
    stop = () => {
      stopVehicle();
      void audio.close();
    };
  },
  dispose() {
    stop?.();
    stop = undefined;
  },
});
