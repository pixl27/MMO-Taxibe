import { describe, expect, it } from 'vitest';
import { InstancedMesh, Raycaster, Scene, Vector3 } from 'three';
import passengersJson from '../../../../shared/config/client/passengers.json' with { type: 'json' };
import type { PassengersConfig } from '@taxibe/shared';
import type { RiderPlace } from '../molecules/rider-places.ts';
import { createBusRiders } from './bus-riders.ts';

const cfg = passengersJson as PassengersConfig;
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
const named = (scene: Scene, name: string): InstancedMesh =>
  scene.getObjectByName(name) as InstancedMesh;

describe('bus riders', () => {
  it('draws seated and standing riders apart, also after growing past its first size', () => {
    const scene = new Scene();
    const riders = createBusRiders(scene, cfg);
    const many = Array.from({ length: 80 }, (_, i) => ({ ...rider(false, i), seated: i < 50 }));
    riders.update(many, many.length);
    expect(named(scene, 'SeatedRiders').count).toBe(50);
    expect(named(scene, 'Riders').count).toBe(30);
    riders.update([], 0);
    expect(named(scene, 'SeatedRiders').count).toBe(0);
  });

  it("marks the unpaid riders of the receveur's bus only", () => {
    const scene = new Scene();
    const riders = createBusRiders(scene, cfg);
    const places = [rider(false, 0), rider(true, 1), rider(false, 2, 'bus-b')];
    riders.update(places, 3);
    expect(named(scene, 'UnpaidMarkers').count).toBe(0);
    riders.markUnpaid('bus-a');
    riders.update(places, 3);
    expect(named(scene, 'UnpaidMarkers').count).toBe(1);
    riders.markUnpaid(undefined);
    riders.update(places, 3);
    expect(named(scene, 'UnpaidMarkers').count).toBe(0);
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
