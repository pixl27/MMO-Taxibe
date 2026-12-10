// Molecule: a playing sound with volume and pitch controls. Loops keep playing at volume 0 when
// silent: changing volume and pitch costs almost nothing, even on low-end phones.
const SMOOTHING_SECONDS = 0.03; // ramps volume and pitch changes so they don't click

export interface Voice {
  setVolume(volume: number): void;
  /** 1 = recorded pitch. */
  setRate(rate: number): void;
  stop(): void;
}

export function startVoice(
  context: AudioContext,
  buffer: AudioBuffer,
  loop: boolean,
  output: AudioNode,
  volume = 0,
  rate = 1,
): Voice {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = loop;
  source.playbackRate.value = rate;
  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(output);
  source.start();
  return {
    setVolume(v) {
      gain.gain.setTargetAtTime(v, context.currentTime, SMOOTHING_SECONDS);
    },
    setRate(r) {
      source.playbackRate.setTargetAtTime(r, context.currentTime, SMOOTHING_SECONDS);
    },
    stop() {
      source.stop();
      gain.disconnect();
    },
  };
}
