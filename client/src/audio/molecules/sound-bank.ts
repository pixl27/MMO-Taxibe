// Molecule: sound id → audio buffer. Generates procedural sounds or downloads files, once each.
import type { AudioConfig, Sound } from '@taxibe/shared';
import { generate } from '../atoms/recipes.ts';

export interface SoundBank {
  sound(id: string): Sound;
  buffer(id: string): Promise<AudioBuffer>;
}

export function createSoundBank(
  context: AudioContext,
  sounds: ReadonlyMap<string, Sound>,
  cfg: AudioConfig,
): SoundBank {
  const cache = new Map<string, Promise<AudioBuffer>>();
  const sound = (id: string): Sound => {
    const entry = sounds.get(id);
    if (!entry) throw new Error(`Unknown sound "${id}" (shared/data/audio/)`);
    return entry;
  };
  const make = async (entry: Sound): Promise<AudioBuffer> => {
    const source = entry.source;
    if (source.type === 'file') {
      const response = await fetch(`${import.meta.env.BASE_URL}${source.url}`);
      if (!response.ok) throw new Error(`Sound "${entry.id}": HTTP ${response.status}`);
      return context.decodeAudioData(await response.arrayBuffer());
    }
    const samples = generate(source, cfg.sampleRate);
    const buffer = context.createBuffer(1, samples.length, cfg.sampleRate);
    buffer.copyToChannel(samples, 0);
    return buffer;
  };
  return {
    sound,
    buffer(id) {
      let promise = cache.get(id);
      if (!promise) cache.set(id, (promise = make(sound(id))));
      return promise;
    },
  };
}
