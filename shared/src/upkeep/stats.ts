// What parts can change on a vehicle, and what the shop shows about it (M10). Pure: the final
// vehicle is always computed from the base vehicle and the fitted parts, never from an already
// changed one, so effects can't add up by mistake. The same function runs on the client
// (prediction) and the server (authority).
import {
  KMH_PER_MPS,
  powertrain,
  type DrivingConfig,
  type VehicleSpec,
} from '../vehicles/index.ts';

/** Shop sections, in display order. */
export const PART_CATEGORIES = ['engine', 'brakes', 'tyres', 'gearing', 'weight', 'aero'] as const;
export type PartCategory = (typeof PART_CATEGORIES)[number];

/** Sections of the garage: the parts, then the skins. */
export const GARAGE_SECTIONS = [...PART_CATEGORIES, 'skins'] as const;
export type GarageSection = (typeof GARAGE_SECTIONS)[number];

/** Driving values a part can multiply. */
export const PART_STATS = [
  'engineForce',
  'maxSpeedKmh',
  'brakeForce',
  'mass',
  'grip',
  'downforce',
] as const;
export type PartStat = (typeof PART_STATS)[number];
export type PartEffects = Readonly<Partial<Record<PartStat, number>>>;

/** The base vehicle with every effect applied. */
export function specWithEffects(base: VehicleSpec, effects: readonly PartEffects[]): VehicleSpec {
  const factor = (stat: PartStat): number =>
    effects.reduce((product, effect) => product * (effect[stat] ?? 1), 1);
  const speed = factor('maxSpeedKmh');
  return {
    ...base,
    performance: {
      ...base.performance,
      engineForce: base.performance.engineForce * factor('engineForce'),
      maxSpeedKmh: base.performance.maxSpeedKmh * speed,
      brakeForce: base.performance.brakeForce * factor('brakeForce'),
      mass: base.performance.mass * factor('mass'),
    },
    assists: { ...base.assists, downforce: base.assists.downforce * factor('downforce') },
    wheels: { ...base.wheels, grip: base.wheels.grip * factor('grip') },
    // A higher top speed stretches every gear with it
    gearbox: {
      ...base.gearbox,
      gearTopSpeedsKmh: base.gearbox.gearTopSpeedsKmh.map((top) => top * speed),
    },
  };
}

/** What the shop shows about a vehicle: estimates on a flat, dry road with a full pedal. */
export interface VehicleStats {
  readonly topSpeedKmh: number;
  /** 0 to 100 km/h. Unit: seconds. */
  readonly secondsTo100: number;
  /** 100 to 0 km/h. Unit: meters. */
  readonly brakingMeters: number;
  /** Hardest cornering at 100 km/h. Unit: g. */
  readonly corneringG: number;
  readonly massKg: number;
}

const REFERENCE_KMH = 100;
const WHEELS = 4;
const DRIVEN_WHEELS = 2;
const FULL_GAS = { throttle: 1, brake: 0 };
/** Stops the estimate for a vehicle that never gets there. Unit: seconds. */
const MAX_SECONDS = 120;

/** `substepSeconds`: physics substep (the wheel brake is an impulse per substep). */
export function vehicleStats(
  spec: VehicleSpec,
  cfg: Pick<DrivingConfig, 'controls' | 'physics'>,
  substepSeconds: number,
): VehicleStats {
  const { mass, brakeForce, maxSpeedKmh } = spec.performance;
  const gravity = Math.abs(cfg.physics.gravity);
  const reference = REFERENCE_KMH / KMH_PER_MPS;
  let speed = 0;
  let secondsTo100 = 0;
  while (speed < reference && secondsTo100 < MAX_SECONDS) {
    const { engineForce } = powertrain(speed * KMH_PER_MPS, FULL_GAS, spec, cfg.controls);
    speed += ((engineForce * DRIVEN_WHEELS) / mass) * substepSeconds;
    secondsTo100 += substepSeconds;
  }
  const deceleration = Math.min(
    (brakeForce * WHEELS) / (mass * substepSeconds),
    spec.wheels.grip * gravity,
  );
  const pressed = (spec.assists.downforce * reference * reference) / (mass * gravity);
  return {
    topSpeedKmh: maxSpeedKmh,
    secondsTo100,
    brakingMeters: (reference * reference) / (2 * deceleration),
    corneringG: spec.wheels.grip * (1 + pressed),
    massKg: mass,
  };
}
