// Organism: the sounds of the player's vehicle. Each vehicle can name its own sounds in its data
// (`sounds`); the rest come from audio.json. When the vehicle appears: the startup sound, then the
// loops fade in and follow its telemetry; one-shots for a hard brake, the handbrake and hits.
import {
  vehicleImpact,
  vehicleSpawned,
  vehicleTelemetry,
  type AudioConfig,
  type EventBus,
  type Rng,
  type VehicleSoundRole,
} from '@taxibe/shared';
import type { SoundBank } from '../molecules/sound-bank.ts';
import { vehicleMix, type VehicleMix } from '../molecules/vehicle-mix.ts';
import { startVoice, type Voice } from '../molecules/voice.ts';

type LoopName = keyof VehicleMix;
const LOOPS: readonly LoopName[] = [
  'engineOnLoad',
  'engineOffLoad',
  'idle',
  'turbo',
  'skid',
  'road',
];

export type VehicleSounds = Readonly<Partial<Record<VehicleSoundRole, string | undefined>>>;

export interface VehicleAudioOptions {
  readonly context: AudioContext;
  readonly output: AudioNode;
  readonly bank: SoundBank;
  readonly events: EventBus;
  readonly cfg: AudioConfig;
  readonly rng: Rng;
  /** The player's vehicle's own sounds, from its data. */
  readonly soundsOf: () => VehicleSounds | undefined;
  readonly onError: (error: unknown) => void;
}

export function createVehicleAudio(o: VehicleAudioOptions): () => void {
  const v = o.cfg.vehicle;
  const voices = new Map<LoopName, Voice>();
  let ids: VehicleSounds = v.sounds;
  let redlineRpm = 0;
  let engineBaseRpm = 1;
  let idleBaseRpm: number | undefined;
  /** Context time the engine was started (it fades in after the startup sound). */
  let startedAt = 0;
  let skid = 0;
  let lastTime = o.context.currentTime;
  let braking: Voice | undefined;
  let wasBraking = false;
  let wasHandbrake = false;
  /** Counts spawns, so loops loaded for an older vehicle are dropped. */
  let spawns = 0;

  const stopLoops = (): void => {
    for (const voice of voices.values()) voice.stop();
    voices.clear();
  };
  const once = (id: string | undefined, volume: number, rate = 1): Voice | undefined => {
    if (!id) return undefined;
    const voice = { current: undefined as Voice | undefined };
    o.bank.buffer(id).then((buffer) => {
      voice.current = startVoice(o.context, buffer, false, o.output, volume, rate);
    }, o.onError);
    // A handle that stops it, whether it has started yet or not
    return {
      setVolume: (value) => voice.current?.setVolume(value),
      setRate: (value) => voice.current?.setRate(value),
      stop: () => voice.current?.stop(),
    };
  };

  const offSpawned = o.events.on(vehicleSpawned, (vehicle) => {
    const spawn = ++spawns;
    redlineRpm = vehicle.redlineRpm;
    ids = { ...v.sounds, ...o.soundsOf() };
    engineBaseRpm = o.bank.sound(ids.engineOnLoad!).baseRpm ?? 1;
    idleBaseRpm = ids.idle ? o.bank.sound(ids.idle).baseRpm : undefined;
    stopLoops();
    startedAt = o.context.currentTime;
    once(ids.startup, v.startup.gain * o.cfg.masterVolume);
    const names = LOOPS.filter((name) => ids[name]);
    Promise.all(names.map(async (name) => [name, await o.bank.buffer(ids[name]!)] as const)).then(
      (buffers) => {
        if (spawn !== spawns) return;
        for (const [name, buffer] of buffers) {
          voices.set(name, startVoice(o.context, buffer, true, o.output));
        }
      },
      o.onError,
    );
  });

  const offTelemetry = o.events.on(vehicleTelemetry, (telemetry) => {
    if (voices.size === 0 || redlineRpm === 0) return;
    const now = o.context.currentTime;
    const dt = now - lastTime;
    lastTime = now;
    skid += (telemetry.skid - skid) * Math.min(1, dt * v.skid.smoothingRate);
    const engineFade = ids.startup
      ? Math.min(
          1,
          Math.max(0, (now - startedAt - v.startup.engineDelaySeconds) / v.startup.fadeSeconds),
        )
      : 1;
    const mix = vehicleMix(
      { telemetry, skid, redlineRpm, engineBaseRpm, idleBaseRpm, engineFade },
      o.cfg,
    );
    for (const name of LOOPS) {
      voices.get(name)?.setVolume(mix[name].volume);
      voices.get(name)?.setRate(mix[name].rate);
    }

    // A hard brake at speed: its sound stops when the pedal is let go
    const speed = telemetry.speedKmh;
    const brake = telemetry.brake >= v.brake.pedalThreshold;
    if (brake && !wasBraking && speed >= v.brake.minSpeedKmh) {
      braking?.stop();
      const strength = Math.min(1, speed / v.brake.fullSpeedKmh);
      braking = once(ids.brake, v.brake.gain * strength * o.cfg.masterVolume);
    } else if (!brake && wasBraking) {
      braking?.stop();
      braking = undefined;
    }
    wasBraking = brake;
    if (telemetry.handbrake && !wasHandbrake) {
      once(ids.handbrake, v.handbrake.gain * o.cfg.masterVolume);
    }
    wasHandbrake = telemetry.handbrake;
  });

  const offImpact = o.events.on(vehicleImpact, ({ strength }) => {
    const { minVolume, pitchMin, pitchMax } = v.impact;
    const volume = Math.max(minVolume, strength) * o.cfg.masterVolume;
    once(ids.impact, volume, o.rng.float(pitchMin, pitchMax));
  });

  return () => {
    offSpawned();
    offTelemetry();
    offImpact();
    braking?.stop();
    stopLoops();
  };
}
