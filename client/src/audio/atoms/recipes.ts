// Atoms: procedural sound generators (design-notes 1.12). Each turns the settings from a sound
// manifest into samples (-1 to 1). Same settings + seed = same sound. The numbers inside each
// recipe shape its waveform (harmonics, filters); what a sound designer tunes is in the manifest.
import { createRng, type ProceduralSource } from '@taxibe/shared';

const TAU = Math.PI * 2;

/** Mono samples, -1 to 1 (backed by a plain ArrayBuffer, as Web Audio requires). */
export type Samples = Float32Array<ArrayBuffer>;

type Params<R extends ProceduralSource['recipe']> = Extract<
  ProceduralSource,
  { recipe: R }
>['params'];

/** Four-stroke diesel: lumpy harmonics + combustion knock + exhaust noise. Loops seamlessly. */
export function diesel(p: Params<'diesel'>, sampleRate: number): Samples {
  const firingHz = (p.recordedRpm / 60) * p.firingsPerRevolution;
  const n = Math.round((sampleRate * p.cycles) / firingHz);
  const out = new Float32Array(n);
  const rng = createRng(p.seed);
  let noise = 0;
  let exhaust = 0;
  for (let i = 0; i < n; i++) {
    const cycle = (i * p.cycles) / n;
    const ph = cycle * TAU;
    let v =
      0.5 * Math.sin(ph) +
      0.28 * Math.sin(2 * ph + 0.4) +
      0.16 * Math.sin(3 * ph + 1.1) +
      0.08 * Math.sin(5 * ph + 0.2) +
      0.25 * Math.sin(0.5 * ph); // uneven, lumpy diesel rumble
    const knock = Math.exp(-(cycle % 1) * 16) * (0.25 + 0.75 * p.load);
    noise += (rng.float(-1, 1) - noise) * 0.35;
    exhaust += (noise - exhaust) * 0.2;
    v += knock * (0.55 + 0.9 * noise);
    v += exhaust * (0.25 + 0.35 * p.load);
    out[i] = v * (0.32 + 0.12 * p.load);
  }
  return out;
}

/** Sum of sine waves. */
export function tones(p: Params<'tones'>, sampleRate: number): Samples {
  const out = new Float32Array(Math.round(sampleRate * p.seconds));
  for (let i = 0; i < out.length; i++) {
    const t = i / sampleRate;
    out[i] = p.partials.reduce(
      (sum, { frequency, amplitude }) => sum + amplitude * Math.sin(TAU * frequency * t),
      0,
    );
  }
  return out;
}

/** Tyre screech: high-passed noise plus a wobbling squeal tone and its octave. */
export function squeal(p: Params<'squeal'>, sampleRate: number): Samples {
  const out = new Float32Array(Math.round(sampleRate * p.seconds));
  const rng = createRng(p.seed);
  let low = 0;
  let high = 0;
  let previous = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sampleRate;
    const noise = rng.float(-1, 1);
    high = 0.92 * (high + noise - previous);
    previous = noise;
    low += (high - low) * 0.35;
    const tone =
      Math.sin(TAU * p.frequency * t + 4 * Math.sin(TAU * 7 * t)) +
      0.4 * Math.sin(TAU * 2 * p.frequency * t + 3 * Math.sin(TAU * 5 * t));
    const wobble = 0.65 + 0.35 * Math.sin(TAU * 3 * t);
    out[i] = (low * 0.7 + tone * 0.35 * wobble) * 0.6;
  }
  return out;
}

/** Rolling road and wind: brownish noise, with its ends blended so the loop doesn't click. */
export function rumble(p: Params<'rumble'>, sampleRate: number): Samples {
  const n = Math.round(sampleRate * p.seconds);
  const fade = Math.min(Math.round(sampleRate * p.crossfadeSeconds), Math.floor(n / 2));
  const raw = new Float32Array(n);
  const rng = createRng(p.seed);
  let a = 0;
  let b = 0;
  for (let i = 0; i < n; i++) {
    a += (rng.float(-1, 1) - a) * 0.08;
    b += (a - b) * 0.3;
    raw[i] = b * 2.6;
  }
  for (let i = 0; i < fade; i++) {
    const t = i / fade;
    raw[i] = (raw[i] ?? 0) * t + (raw[n - fade + i] ?? 0) * (1 - t);
  }
  return raw.slice(0, n - fade);
}

/** Impact: a low decaying tone, a noise burst and a higher knock. */
export function thud(p: Params<'thud'>, sampleRate: number): Samples {
  const out = new Float32Array(Math.round(sampleRate * p.seconds));
  const rng = createRng(p.seed);
  for (let i = 0; i < out.length; i++) {
    const t = i / sampleRate;
    out[i] =
      Math.sin(TAU * p.frequency * t) * Math.exp(-t * 8) * 0.9 +
      rng.float(-1, 1) * Math.exp(-t * 30) * 0.6 +
      Math.sin(TAU * p.frequency * 2.4 * t) * Math.exp(-t * 14) * 0.4;
  }
  return out;
}

/** Runs the recipe named by a manifest entry. Samples are clipped to -1..1. */
export function generate(source: ProceduralSource, sampleRate: number): Samples {
  let samples: Samples;
  switch (source.recipe) {
    case 'diesel':
      samples = diesel(source.params, sampleRate);
      break;
    case 'tones':
      samples = tones(source.params, sampleRate);
      break;
    case 'squeal':
      samples = squeal(source.params, sampleRate);
      break;
    case 'rumble':
      samples = rumble(source.params, sampleRate);
      break;
    case 'thud':
      samples = thud(source.params, sampleRate);
      break;
  }
  for (let i = 0; i < samples.length; i++) samples[i] = Math.max(-1, Math.min(1, samples[i] ?? 0));
  return samples;
}
