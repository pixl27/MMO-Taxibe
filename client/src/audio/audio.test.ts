import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { AudioConfig, SoundManifest, VehicleTelemetry } from '@taxibe/shared';
import audioJson from '../../../shared/config/client/audio.json';
import vanSounds from '../../../shared/data/audio/van.json';
import vehicleSounds from '../../../shared/data/audio/vehicle.json';
import vanJson from '../../../shared/data/vehicles/van.json';
import { generate } from './atoms/recipes.ts';
import { vehicleMix } from './molecules/vehicle-mix.ts';

const cfg = audioJson as AudioConfig;
const manifest = vehicleSounds as SoundManifest;
const RATE = cfg.sampleRate;

describe('procedural recipes', () => {
  for (const sound of manifest.sounds) {
    if (sound.source.type !== 'procedural') continue;
    const source = sound.source;
    it(`${sound.id}: makes the same samples every time, within -1..1`, () => {
      const a = generate(source, RATE);
      const b = generate(source, RATE);
      expect(a.length).toBeGreaterThan(RATE / 10);
      expect(a).toEqual(b);
      expect(a.every((s) => s >= -1 && s <= 1)).toBe(true);
      expect(a.some((s) => Math.abs(s) > 0.01)).toBe(true);
    });
  }

  it('diesel loop length is a whole number of firing cycles', () => {
    const source = manifest.sounds.find((s) => s.id === 'vehicle.engineOnLoad')?.source;
    if (source?.type !== 'procedural' || source.recipe !== 'diesel') throw new Error('no diesel');
    const firingHz = (source.params.recordedRpm / 60) * source.params.firingsPerRevolution;
    const expected = (RATE * source.params.cycles) / firingHz;
    expect(generate(source, RATE).length).toBe(Math.round(expected));
  });
});

describe('vehicle mix', () => {
  const telemetry: VehicleTelemetry = {
    speedKmh: 0,
    gear: 1,
    rpm: 850,
    load: 0,
    shifting: false,
    skid: 0,
    brake: 0,
    handbrake: false,
    grounded: true,
    offroad: false,
    position: [0, 0, 0],
    yaw: 0,
  };
  const mix = (t: Partial<VehicleTelemetry>, skid = 0) =>
    vehicleMix(
      { telemetry: { ...telemetry, ...t }, skid, redlineRpm: 4300, engineBaseRpm: 1000 },
      cfg,
    );

  it('idles on the off-load loop only', () => {
    const m = mix({});
    expect(m.engineOnLoad.volume).toBe(0);
    expect(m.engineOffLoad.volume).toBeGreaterThan(0);
  });

  it('raises engine pitch with rpm, within the limits', () => {
    expect(mix({ rpm: 2000 }).engineOnLoad.rate).toBeCloseTo(2);
    expect(mix({ rpm: 100_000 }).engineOnLoad.rate).toBe(cfg.vehicle.engine.pitchMax);
  });

  it('fades in the on-load loop with the throttle', () => {
    expect(mix({ load: 1, rpm: 3000 }).engineOnLoad.volume).toBeGreaterThan(0.3);
  });

  it('gets louder road noise with speed and none in the air at low speed', () => {
    expect(mix({ speedKmh: 120 }).road.volume).toBeGreaterThan(mix({ speedKmh: 20 }).road.volume);
    expect(mix({ speedKmh: 10, grounded: false }).road.volume).toBe(0);
  });

  it('plays the idle loop at idle, the engine loops above it, after the startup', () => {
    const at = (t: Partial<VehicleTelemetry>, engineFade = 1) =>
      vehicleMix(
        {
          telemetry: { ...telemetry, ...t },
          skid: 0,
          redlineRpm: 4300,
          engineBaseRpm: 1000,
          idleBaseRpm: 800,
          engineFade,
        },
        cfg,
      );
    expect(at({ rpm: 800 }).idle.volume).toBeGreaterThan(0);
    expect(at({ rpm: 800 }).engineOffLoad.volume).toBe(0);
    expect(at({ rpm: 3000 }).idle.volume).toBe(0);
    expect(at({ rpm: 3000 }).engineOffLoad.volume).toBeGreaterThan(0);
    expect(at({ rpm: 800 }, 0).idle.volume).toBe(0);
    // No idle sound: the engine loops idle, as before
    expect(mix({}).idle.volume).toBe(0);
  });

  it('follows the tyre squeal', () => {
    expect(mix({}, 0).skid.volume).toBe(0);
    expect(mix({ speedKmh: 60 }, 1).skid.volume).toBeCloseTo(
      cfg.vehicle.skid.gain * cfg.masterVolume,
    );
  });
});

describe('vehicle sounds', () => {
  it('the van names sounds that exist, with files under client/public/', () => {
    const sounds = new Map(
      [...(vanSounds as SoundManifest).sounds, ...manifest.sounds].map((s) => [s.id, s]),
    );
    for (const id of Object.values((vanJson as { sounds: Record<string, string> }).sounds)) {
      const sound = sounds.get(id);
      expect(sound, id).toBeDefined();
      if (sound?.source.type === 'file') {
        expect(existsSync(new URL(`../../public/${sound.source.url}`, import.meta.url))).toBe(true);
      }
    }
  });
});
