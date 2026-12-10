import { beforeAll, describe, expect, it } from 'vitest';
import { configId } from '../core/config-reader.ts';
import { loadConfig } from '../core/node/config-files.ts';
import { loadModuleData } from '../core/node/data-files.ts';
import { arcadeAssists, isFlipped, type ChassisState } from './assists.ts';
import type { DrivingConfig } from './config.schema.ts';
import { checkVehiclesData, type VehicleSpec } from './data.schema.ts';
import { initialGearbox, stepGearbox } from './gearbox.ts';
import { moveToward } from './math.ts';
import { powertrain } from './powertrain.ts';
import { skidAmount, type SkidInput } from './skid.ts';
import { nextSteer, steerLock } from './steering.ts';
import { antiRollForces } from './suspension.ts';
import { vec3, ZERO } from './vector.ts';

let van: VehicleSpec;
let cfg: DrivingConfig;

beforeAll(async () => {
  van = (await loadModuleData('vehicles')).get('van') as VehicleSpec;
  cfg = (await loadConfig()).get(configId('client', 'driving')) as DrivingConfig;
});

describe('vehicle data', () => {
  it('loads the van and the driving config', () => {
    expect(van.id).toBe('van');
    expect(cfg.testTrack.vehicleId).toBe('van');
  });

  it('flags gears that do not go up and swapped axles', () => {
    const bad: VehicleSpec = {
      ...van,
      gearbox: { ...van.gearbox, gearTopSpeedsKmh: [40, 30] },
      wheels: { ...van.wheels, frontAxleZ: -2, rearAxleZ: 2 },
    };
    const problems = checkVehiclesData(new Map([['van', bad]]));
    expect(problems).toHaveLength(2);
  });
});

describe('steering', () => {
  it('has less lock at top speed', () => {
    expect(steerLock(0, van)).toBeCloseTo(van.steering.maxSteer);
    expect(steerLock(van.performance.maxSpeedKmh, van)).toBeCloseTo(van.steering.highSpeedSteer);
  });

  it('turns in at steerSpeed and returns faster', () => {
    const dt = 0.1;
    expect(nextSteer(0, 1, 0, dt, van)).toBeCloseTo(van.steering.steerSpeed * dt);
    expect(nextSteer(0.5, 0, 0, dt / 2, van)).toBeCloseTo(
      0.5 - (van.steering.steerReturnSpeed * dt) / 2,
    );
  });

  it('never goes past the lock', () => {
    let steer = 0;
    for (let i = 0; i < 100; i++) steer = nextSteer(steer, 1, 0, 0.1, van);
    expect(steer).toBeCloseTo(van.steering.maxSteer);
  });

  it('moveToward stops at the target', () => {
    expect(moveToward(0, 1, 5)).toBe(1);
    expect(moveToward(0, -1, 0.25)).toBe(-0.25);
  });
});

describe('powertrain', () => {
  const drive = (speedKmh: number, throttle: number, brake: number) =>
    powertrain(speedKmh, { throttle, brake }, van, cfg.controls);

  it('gives full engine force from a standstill', () => {
    expect(drive(0, 1, 0)).toEqual({ engineForce: van.performance.engineForce, brake: 0 });
  });

  it('fades power to zero at top speed and brakes above it', () => {
    const atTop = drive(van.performance.maxSpeedKmh, 1, 0);
    expect(atTop.engineForce).toBe(0);
    expect(drive(van.performance.maxSpeedKmh + 10, 1, 0).brake).toBe(cfg.controls.overspeedBrake);
  });

  it('brakes when moving and reverses when stopped', () => {
    expect(drive(50, 0, 1)).toEqual({ engineForce: 0, brake: van.performance.brakeForce });
    const reverse = drive(0, 0, 1);
    expect(reverse.engineForce).toBeLessThan(0);
  });

  it('stops reversing at the reverse speed limit', () => {
    expect(drive(-van.performance.reverseSpeedKmh - 1, 0, 1).engineForce).toBe(0);
  });

  it('uses the gas pedal as a brake while rolling backwards', () => {
    expect(drive(-10, 1, 0)).toEqual({ engineForce: 0, brake: van.performance.brakeForce });
  });

  it('engine-brakes with no pedal', () => {
    expect(drive(30, 0, 0).brake).toBe(cfg.controls.engineBrake);
  });
});

describe('gearbox', () => {
  const run = (speedKmh: number, throttle: number, seconds: number) => {
    let state = initialGearbox(van);
    for (let t = 0; t < seconds; t += 1 / 30) {
      state = stepGearbox(state, { speedKmh, throttle }, 1 / 30, van, cfg.gearbox);
    }
    return state;
  };

  it('idles at a standstill', () => {
    expect(run(0, 0, 2).rpm).toBeCloseTo(van.gearbox.idleRpm, 0);
  });

  it('picks the gear for the speed', () => {
    expect(run(30, 1, 2).gear).toBe(2);
    expect(run(140, 1, 2).gear).toBe(6);
  });

  it('stays between idle and redline', () => {
    for (const speed of [5, 40, 90, 150]) {
      const { rpm } = run(speed, 1, 3);
      expect(rpm).toBeGreaterThanOrEqual(van.gearbox.idleRpm);
      expect(rpm).toBeLessThanOrEqual(van.gearbox.redlineRpm);
    }
  });

  it('stays in first gear in reverse', () => {
    expect(run(-20, 1, 2).gear).toBe(1);
  });
});

describe('arcade assists', () => {
  const upright: ChassisState = {
    right: vec3(1, 0, 0),
    up: vec3(0, 1, 0),
    forward: vec3(0, 0, 1),
    linearVelocity: vec3(0, 0, 20),
    angularVelocity: ZERO,
    groundedWheels: 4,
    steer: 0,
    handbrake: false,
  };

  it('does nothing to an upright car going straight, apart from downforce', () => {
    const { force, torque } = arcadeAssists(upright, van, cfg.assists, cfg.physics.gravity);
    expect(force.x).toBeCloseTo(0);
    expect(force.y).toBeLessThan(0);
    expect(torque.x).toBeCloseTo(0);
    expect(torque.y).toBeCloseTo(0);
    expect(torque.z).toBeCloseTo(0);
  });

  it('pushes against a sideways slide', () => {
    const sliding = { ...upright, linearVelocity: vec3(3, 0, 20) };
    expect(arcadeAssists(sliding, van, cfg.assists, cfg.physics.gravity).force.x).toBeLessThan(0);
  });

  it('lets the car slide with the handbrake', () => {
    const drifting = { ...upright, linearVelocity: vec3(3, 0, 20), handbrake: true };
    expect(arcadeAssists(drifting, van, cfg.assists, cfg.physics.gravity).force.x).toBeCloseTo(0);
  });

  it('yaws left when steering left while moving forwards', () => {
    const turning = { ...upright, steer: 0.3 };
    expect(arcadeAssists(turning, van, cfg.assists, cfg.physics.gravity).torque.y).toBeGreaterThan(
      0,
    );
  });

  it('only rights a car in the air', () => {
    const tilted = { ...upright, up: vec3(0.5, 0.866, 0), groundedWheels: 0 };
    const { force, torque } = arcadeAssists(tilted, van, cfg.assists, cfg.physics.gravity);
    expect(force).toEqual(ZERO);
    expect(torque.z).toBeGreaterThan(0); // rolls the roof (leaning to +X) back up
  });

  it('leaves body roll to the suspension on the ground', () => {
    const leaning = { ...upright, up: vec3(0.2, 0.98, 0), angularVelocity: vec3(0, 0, 1) };
    const { torque } = arcadeAssists(leaning, van, cfg.assists, cfg.physics.gravity);
    expect(torque.x).toBeCloseTo(0);
    expect(torque.z).toBeCloseTo(0);
  });

  it('never asks for a faster turn than the tyres can hold', () => {
    const speed = 30;
    const fast = { ...upright, linearVelocity: vec3(0, 0, speed), steer: 0.6 };
    const gripYawRate = (van.wheels.grip * Math.abs(cfg.physics.gravity)) / speed;
    const { torque } = arcadeAssists(fast, van, cfg.assists, cfg.physics.gravity);
    expect(torque.y).toBeCloseTo(gripYawRate * van.performance.mass * van.assists.yawAssist);
  });

  it('detects a car stuck on its roof', () => {
    expect(isFlipped(vec3(0, -1, 0), 0, cfg.assists)).toBe(true);
    expect(isFlipped(vec3(0, 1, 0), 0, cfg.assists)).toBe(false);
    expect(isFlipped(vec3(0, -1, 0), 10, cfg.assists)).toBe(false);
  });
});

describe('skid', () => {
  const base: SkidInput = {
    speedKmh: 60,
    lateralSpeed: 0,
    handbrake: false,
    brake: 0,
    grounded: true,
    offroad: false,
  };

  it('is silent when driving straight', () => {
    expect(skidAmount(base, cfg.skid)).toBe(0);
  });

  it('squeals when sliding, less on dirt, never in the air', () => {
    const sliding = { ...base, lateralSpeed: 10 };
    expect(skidAmount(sliding, cfg.skid)).toBe(1);
    expect(skidAmount({ ...sliding, offroad: true }, cfg.skid)).toBeCloseTo(cfg.skid.offroadFactor);
    expect(skidAmount({ ...sliding, grounded: false }, cfg.skid)).toBe(0);
  });

  it('squeals on hard braking at speed', () => {
    expect(skidAmount({ ...base, speedKmh: 100, brake: 1 }, cfg.skid)).toBeGreaterThan(0);
  });
});

describe('anti-roll bar', () => {
  const wheel = (compression: number, force = 5000, grounded = true) => ({
    grounded,
    compression,
    force,
  });

  it('pushes the more compressed side up and the other down by the same amount', () => {
    const [left, right] = antiRollForces(wheel(0.2), wheel(0.1), 1000);
    expect(left).toBeCloseTo(100);
    expect(right).toBeCloseTo(-100);
  });

  it('never makes a spring pull', () => {
    const [, right] = antiRollForces(wheel(0.2), wheel(0, 30), 1000);
    expect(right).toBe(-30);
  });

  it('gives nothing to a wheel in the air', () => {
    const [left, right] = antiRollForces(wheel(0.2), wheel(0.3, 5000, false), 1000);
    expect(right).toBe(0);
    expect(left).toBeCloseTo(200);
  });
});
