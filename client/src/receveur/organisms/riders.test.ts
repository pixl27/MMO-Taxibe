import { describe, expect, it } from 'vitest';
import { Color, InstancedMesh, Raycaster, Scene, Vector3 } from 'three';
import receveurJson from '../../../../shared/config/client/receveur.json' with { type: 'json' };
import type { ReceveurConfig } from '@taxibe/shared';
import { createRiders, type RiderPlace } from './riders.ts';

const cfg = receveurJson as ReceveurConfig;
const bus = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 };
const rider = (paid: boolean, i: number): RiderPlace => ({
  passengerId: `p${i}`,
  bus,
  x: 0,
  y: 0,
  z: i,
  yaw: 0,
  seated: true,
  paid,
});
const mesh = (scene: Scene): InstancedMesh => scene.getObjectByName('Riders') as InstancedMesh;
const colorAt = (scene: Scene, i: number): string => {
  const c = new Color();
  mesh(scene).getColorAt(i, c);
  return `#${c.getHexString()}`;
};

describe('riders', () => {
  it('has its color buffer before the first frame, so the renderer builds it with colors', () => {
    // Regression: the WebGPU renderer built the material without per-rider colors (all white)
    const scene = new Scene();
    createRiders(scene, cfg.riders, cfg.outline);
    expect(mesh(scene).instanceColor).not.toBeNull();
  });

  it('colors riders by paid or unpaid, also after growing past its first size', () => {
    const scene = new Scene();
    const riders = createRiders(scene, cfg.riders, cfg.outline);
    const many = Array.from({ length: 40 }, (_, i) => rider(i % 2 === 1, i));
    riders.update(many);
    expect(mesh(scene).instanceColor).not.toBeNull();
    expect(mesh(scene).count).toBe(40);
    expect(colorAt(scene, 0)).toBe(cfg.riders.unpaidColor);
    expect(colorAt(scene, 1)).toBe(cfg.riders.paidColor);
  });

  it('still picks the riders after their bus has driven on', () => {
    // Regression: the pick bounds were worked out once, so riders were missed once the bus moved
    const scene = new Scene();
    const riders = createRiders(scene, cfg.riders, cfg.outline);
    const ray = new Raycaster();
    const down = new Vector3(0, -1, 0);
    const at = (x: number): RiderPlace[] => [{ ...rider(false, 0), bus: { ...bus, x } }];
    riders.update(at(0));
    ray.set(new Vector3(0.05, 5, 0), down);
    expect(riders.pick(ray)).toBe(0);
    riders.update(at(50));
    ray.set(new Vector3(50.05, 5, 0), down);
    expect(riders.pick(ray)).toBe(0);
  });
});
