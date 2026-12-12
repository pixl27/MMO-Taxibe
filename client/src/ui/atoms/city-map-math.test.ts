import { generateGridCity, type CityConfig } from '@taxibe/shared';
import { describe, expect, it } from 'vitest';
import cityJson from '../../../../shared/config/client/city.json' with { type: 'json' };
import { areaOf, arrowRotation, mapView } from './city-map-math.ts';

const layout = generateGridCity((cityJson as unknown as CityConfig).testCity);
const SIZE = 600;
const MARGIN = 10;

describe('big map', () => {
  it('shows the place the bus is in', () => {
    expect(areaOf(layout, [layout.spawn.position[0], layout.spawn.position[2]])).toBe('city');
    const { arrival } = layout.portals.find(({ to }) => to === 'speedRoad')!;
    expect(areaOf(layout, [arrival.position[0], arrival.position[2]])).toBe('speedRoad');
  });

  it('fits the whole city and the whole speed road, circles included', () => {
    for (const area of ['city', 'speedRoad'] as const) {
      const view = mapView(layout, area, SIZE, MARGIN);
      const here = (p: readonly [number, number]): boolean => areaOf(layout, p) === area;
      const points = [
        ...layout.portals.map(({ door }) => door),
        ...layout.route.path,
        ...layout.walls.map((b) => [b.x, b.z] as const),
      ].filter(here);
      expect(points.length).toBeGreaterThan(0);
      for (const point of points) {
        for (const pixel of view.toMap(point)) {
          expect(pixel).toBeGreaterThanOrEqual(MARGIN);
          expect(pixel).toBeLessThanOrEqual(SIZE - MARGIN);
        }
      }
    }
  });

  it('points the arrow the way the bus moves on the map', () => {
    const { toMap } = mapView(layout, 'city', SIZE, MARGIN);
    for (const yaw of [0, 1, Math.PI / 2, 3, -2]) {
      const from = toMap([0, 0]);
      const to = toMap([Math.sin(yaw), Math.cos(yaw)]);
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      // "Up" (0, -1) turned by the canvas rotation
      const a = arrowRotation(yaw);
      expect((to[0] - from[0]) / length).toBeCloseTo(Math.sin(a));
      expect((to[1] - from[1]) / length).toBeCloseTo(-Math.cos(a));
    }
  });
});
