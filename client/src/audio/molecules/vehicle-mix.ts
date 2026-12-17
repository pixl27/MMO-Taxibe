// Molecule: vehicle state → volume and pitch of each vehicle sound (pure, so it can be tested).
// Engine pitch follows rpm; the on-load loop fades in with the throttle, the off-load loop when
// coasting; an idle loop (when the vehicle has one) near idle rpm; turbo whine at high load and rpm; tyre squeal; road and wind noise with speed.
import type { AudioConfig, VehicleTelemetry } from '@taxibe/shared';

export interface Channel {
  readonly volume: number;
  readonly rate: number;
}

export interface VehicleMix {
  readonly engineOnLoad: Channel;
  readonly engineOffLoad: Channel;
  readonly idle: Channel;
  readonly turbo: Channel;
  readonly skid: Channel;
  readonly road: Channel;
}

export interface MixInput {
  readonly telemetry: VehicleTelemetry;
  /** Smoothed tyre squeal, 0 to 1. */
  readonly skid: number;
  readonly redlineRpm: number;
  /** Engine speed of the engine loops. Unit: rpm. */
  readonly engineBaseRpm: number;
  /** Engine speed of the idle loop; none when the vehicle has no idle sound. Unit: rpm. */
  readonly idleBaseRpm?: number | undefined;
  /** 0 to 1: the engine fading in after its startup sound. */
  readonly engineFade?: number;
}

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

export function vehicleMix(input: MixInput, cfg: AudioConfig): VehicleMix {
  const { telemetry: t, redlineRpm } = input;
  const v = cfg.vehicle;
  const master = cfg.masterVolume;
  const speed = Math.abs(t.speedKmh);
  const rpm01 = t.rpm / redlineRpm;
  const enginePitch = clamp(t.rpm / input.engineBaseRpm, v.engine.pitchMin, v.engine.pitchMax);
  const speed01 = clamp(speed / v.road.fullSpeedKmh, 0, 1);
  const fade = input.engineFade ?? 1;
  // Near idle the idle loop plays instead of the engine loops
  const idleShare = input.idleBaseRpm
    ? (1 - clamp((t.rpm - input.idleBaseRpm) / v.idle.fadeRpm, 0, 1)) *
      (1 - t.load * v.idle.loadCut)
    : 0;
  const engine = fade * (1 - idleShare);
  const rolling = t.grounded || speed > v.road.airborneMinSpeedKmh;
  return {
    engineOnLoad: {
      volume:
        (v.engine.onLoadBase + v.engine.onLoadRpm * rpm01) *
        t.load *
        v.engine.onLoadGain *
        engine *
        master,
      rate: enginePitch,
    },
    engineOffLoad: {
      volume:
        (v.engine.offLoadBase + v.engine.offLoadRpm * rpm01) *
        (1 - t.load * v.engine.offLoadCut) *
        v.engine.offLoadGain *
        engine *
        master,
      rate: enginePitch,
    },
    idle: {
      volume: v.idle.gain * idleShare * fade * master,
      rate: clamp(t.rpm / (input.idleBaseRpm ?? 1), v.engine.pitchMin, v.engine.pitchMax),
    },
    turbo: {
      volume: v.turbo.gain * t.load * rpm01 * rpm01 * fade * master,
      rate: clamp(v.turbo.pitchBase + rpm01 * v.turbo.pitchRpm, v.turbo.pitchMin, v.turbo.pitchMax),
    },
    skid: {
      volume: input.skid * v.skid.gain * master,
      rate: v.skid.pitchBase + clamp(speed / v.skid.pitchFullSpeedKmh, 0, v.skid.pitchRange),
    },
    road: {
      volume: rolling ? (v.road.base + v.road.gain * speed01 ** v.road.exponent) * master : 0,
      rate: v.road.pitchBase + speed01 * v.road.pitchRange,
    },
  };
}
