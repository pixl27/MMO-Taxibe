import { Quaternion, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DrivingConfig, VehicleSpec } from '@taxibe/shared';
import drivingJson from '../../../../shared/config/client/driving.json';
import vanJson from '../../../../shared/data/vehicles/van.json';
import { createPhysicsWorld, initPhysics, RAPIER } from '../atoms/physics.ts';
import { createVehicleBody, type VehicleControls } from './vehicle-body.ts';

const cfg = drivingJson as DrivingConfig;
const van = vanJson as VehicleSpec;
const STEP = 1 / 60;

function setup() {
  const world = createPhysicsWorld(cfg.physics);
  world.timestep = STEP;
  // Flat ground, top at y = 0
  world.createCollider(RAPIER.ColliderDesc.cuboid(500, 0.5, 500).setTranslation(0, -0.5, 0));
  const spawn = { position: new Vector3(0, 1, 0), quaternion: new Quaternion() };
  const body = createVehicleBody(world, van, spawn, cfg);
  const run = (controls: VehicleControls, seconds: number): void => {
    for (let t = 0; t < seconds; t += STEP) {
      body.step(controls, STEP);
      world.step();
    }
  };
  return { body, run };
}

const idle: VehicleControls = { steer: 0, throttle: 0, brake: 0, handbrake: false };

beforeAll(() => initPhysics());

describe('vehicle body', () => {
  it('settles on its four wheels', () => {
    const { body, run } = setup();
    run(idle, 2);
    expect(body.groundedWheels()).toBe(4);
    expect(body.axes().up.y).toBeGreaterThan(0.99);
    expect(Math.abs(body.speedKmh())).toBeLessThan(1);
  });

  it('drives forward (+Z) with the gas pedal', () => {
    const { body, run } = setup();
    run(idle, 1);
    run({ ...idle, throttle: 1 }, 4);
    expect(body.speedKmh()).toBeGreaterThan(30);
    expect(body.pose().position.z).toBeGreaterThan(10);
  });

  it('turns left (towards +X) when steering left', () => {
    const { body, run } = setup();
    run(idle, 1);
    run({ ...idle, throttle: 1 }, 2);
    run({ ...idle, throttle: 0.5, steer: 1 }, 2);
    expect(body.axes().forward.x).toBeGreaterThan(0.3);
  });

  it('reverses with the brake pedal when stopped', () => {
    const { body, run } = setup();
    run(idle, 1);
    run({ ...idle, brake: 1 }, 3);
    expect(body.speedKmh()).toBeLessThan(-5);
  });

  it('resets back to the spawn', () => {
    const { body, run } = setup();
    run({ ...idle, throttle: 1 }, 2);
    body.reset(true);
    expect(body.pose().position.z).toBeCloseTo(0);
    expect(body.speedKmh()).toBe(0);
  });
});
