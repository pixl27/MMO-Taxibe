import { beforeAll, describe, expect, it } from 'vitest';
import drivingJson from '../../config/client/driving.json' with { type: 'json' };
import vanJson from '../../data/vehicles/van.json' with { type: 'json' };
import type { DrivingConfig, VehicleSpec } from '../vehicles/index.ts';
import { readStateFields, writeStateFields, type VehicleStateFields } from './state-fields.ts';
import { createPhysicsWorld, initPhysics, RAPIER } from './rapier.ts';
import { createVehicleBody, type VehicleControls } from './vehicle-body.ts';
import { commandFromControls, controlsFromCommand, createSelfReset } from './vehicle-sim.ts';
import { yawQuat } from './quat.ts';

const cfg = drivingJson as DrivingConfig;
const van = vanJson as unknown as VehicleSpec;
const STEP = 1 / 60;

function setup() {
  const world = createPhysicsWorld(cfg.physics);
  world.timestep = STEP;
  // Flat ground, top at y = 0
  world.createCollider(RAPIER.ColliderDesc.cuboid(500, 0.5, 500).setTranslation(0, -0.5, 0));
  const spawn = { position: { x: 0, y: 1, z: 0 }, quaternion: yawQuat(0) };
  const body = createVehicleBody(world, van, spawn, cfg);
  const run = (controls: VehicleControls, seconds: number): void => {
    for (let t = 0; t < seconds; t += STEP) {
      body.step(controls, STEP);
      world.step();
    }
  };
  return { world, body, run };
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

  it('restores a snapshot written to and read from the wire fields', () => {
    const { body, run } = setup();
    run({ ...idle, throttle: 1 }, 2);
    const fields = {} as VehicleStateFields;
    writeStateFields(fields, body.snapshot());
    const saved = readStateFields(fields);
    run({ ...idle, brake: 1 }, 1);
    body.restore(saved);
    expect(body.pose().position.z).toBeCloseTo(saved.position.z);
    expect(body.speedKmh()).toBeGreaterThan(20);
    expect(body.steerAngle).toBe(saved.steer);
  });

  it('puts a vehicle that fell off the world back at the spawn', () => {
    const { body } = setup();
    body.restore({ ...body.snapshot(), position: { x: 0, y: cfg.reset.fallHeight - 1, z: 0 } });
    expect(createSelfReset(cfg).check(body, STEP)).toBe(true);
    expect(body.pose().position.y).toBeCloseTo(1);
  });
});

describe('drive commands', () => {
  it('map the wire axes to pedals and back', () => {
    const controls = controlsFromCommand({ throttle: -0.5, steer: 1, handbrake: true });
    expect(controls).toEqual({ steer: -1, throttle: 0, brake: 0.5, handbrake: true });
    expect(commandFromControls(controls)).toEqual({ throttle: -0.5, steer: 1, handbrake: true });
  });
});
