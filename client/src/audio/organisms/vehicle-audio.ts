// Organism: the sounds of the player's vehicle. Starts its loops when the vehicle appears and
// follows its telemetry; plays a thud on hits.
import {
  vehicleImpact,
  vehicleSpawned,
  vehicleTelemetry,
  type AudioConfig,
  type EventBus,
  type Rng,
} from '@taxibe/shared';
import type { SoundBank } from '../molecules/sound-bank.ts';
import { vehicleMix, type VehicleMix } from '../molecules/vehicle-mix.ts';
import { startVoice, type Voice } from '../molecules/voice.ts';

type LoopName = keyof VehicleMix;
const LOOPS: readonly LoopName[] = ['engineOnLoad', 'engineOffLoad', 'turbo', 'skid', 'road'];

export interface VehicleAudioOptions {
  readonly context: AudioContext;
  readonly output: AudioNode;
  readonly bank: SoundBank;
  readonly events: EventBus;
  readonly cfg: AudioConfig;
  readonly rng: Rng;
  readonly onError: (error: unknown) => void;
}

export function createVehicleAudio(o: VehicleAudioOptions): () => void {
  const ids = o.cfg.vehicle.sounds;
  const voices = new Map<LoopName, Voice>();
  let redlineRpm = 0;
  let skid = 0;
  let lastTime = o.context.currentTime;
  const engineBaseRpm = o.bank.sound(ids.engineOnLoad).baseRpm ?? 1;

  const offSpawned = o.events.on(vehicleSpawned, (vehicle) => {
    redlineRpm = vehicle.redlineRpm;
    if (voices.size > 0) return;
    Promise.all(LOOPS.map(async (name) => [name, await o.bank.buffer(ids[name])] as const)).then(
      (buffers) => {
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
    skid += (telemetry.skid - skid) * Math.min(1, dt * o.cfg.vehicle.skid.smoothingRate);
    const mix = vehicleMix({ telemetry, skid, redlineRpm, engineBaseRpm }, o.cfg);
    for (const name of LOOPS) {
      voices.get(name)?.setVolume(mix[name].volume);
      voices.get(name)?.setRate(mix[name].rate);
    }
  });

  const offImpact = o.events.on(vehicleImpact, ({ strength }) => {
    const { minVolume, pitchMin, pitchMax } = o.cfg.vehicle.impact;
    o.bank.buffer(ids.impact).then((buffer) => {
      const volume = Math.max(minVolume, strength) * o.cfg.masterVolume;
      startVoice(o.context, buffer, false, o.output, volume, o.rng.float(pitchMin, pitchMax));
    }, o.onError);
  });

  return () => {
    offSpawned();
    offTelemetry();
    offImpact();
    for (const voice of voices.values()) voice.stop();
    voices.clear();
  };
}
