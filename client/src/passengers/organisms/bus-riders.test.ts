import { describe, expect, it } from 'vitest';
import { Color, InstancedMesh, Raycaster, Scene, Vector3 } from 'three';
import passengersJson from '../../../../shared/config/client/passengers.json' with { type: 'json' };
import type { PassengersConfig } from '@taxibe/shared';
import type { RiderPlace } from '../molecules/rider-places.ts';
import { createBusRiders } from './bus-riders.ts';

const cfg = (passengersJson as PassengersConfig).riders;
const OUTLINE_METERS = 0.04;
const bus = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 };
const rider = (paid: boolean, i: number, busId = 'bus-a'): RiderPlace => ({
  passengerId: `p${i}`,
  busId,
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

describe('bus riders', () => {
  it('has its color buffer before the first frame, so the renderer builds it with colors', () => {
    // Regression: the WebGPU renderer built the material without per-rider colors (all white)
    const scene = new Scene();
    createBusRiders(scene, cfg);
    expect(mesh(scene).instanceColor).not.toBeNull();
  });

  it('colors riders by paid or unpaid, also after growing past its first size', () => {
    const scene = new Scene();
    const riders = createBusRiders(scene, cfg);
    const many = Array.from({ length: 80 }, (_, i) => rider(i % 2 === 1, i));
    riders.update(many, many.length);
    expect(mesh(scene).instanceColor).not.toBeNull();
    expect(mesh(scene).count).toBe(80);
    expect(colorAt(scene, 0)).toBe(cfg.unpaidColor);
    expect(colorAt(scene, 1)).toBe(cfg.paidColor);
  });

  it('still picks the riders after their bus has driven on', () => {
    // Regression: the pick bounds were worked out once, so riders were missed once the bus moved
    const scene = new Scene();
    const riders = createBusRiders(scene, cfg);
    const ray = new Raycaster();
    const down = new Vector3(0, -1, 0);
    const at = (x: number): RiderPlace[] => [{ ...rider(false, 0), bus: { ...bus, x } }];
    riders.update(at(0), 1);
    ray.set(new Vector3(0.05, 5, 0), down);
    expect(riders.pick(ray, 'bus-a')).toBe('p0');
    riders.update(at(50), 1);
    ray.set(new Vector3(50.05, 5, 0), down);
    expect(riders.pick(ray, 'bus-a')).toBe('p0');
  });

  it('picks only the riders of the asked bus, and outlines a rider by passenger', () => {
    const scene = new Scene();
    const riders = createBusRiders(scene, cfg);
    riders.update([rider(false, 0, 'bus-a'), rider(false, 1, 'bus-b')], 2);
    const ray = new Raycaster(new Vector3(0.05, 5, 1), new Vector3(0, -1, 0));
    expect(riders.pick(ray, 'bus-b')).toBe('p1');
    expect(riders.pick(ray, 'bus-a')).toBeUndefined();
    const outline = scene.getObjectByName('RiderOutline')!;
    riders.outline('p1', '#ffffff', OUTLINE_METERS);
    expect(outline.visible).toBe(true);
    riders.outline('nobody', '#ffffff', OUTLINE_METERS);
    expect(outline.visible).toBe(false);
  });
});
