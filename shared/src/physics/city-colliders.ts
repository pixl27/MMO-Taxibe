// Makes a generated city solid: the ground, blocks, parks, buildings, walls and speed road as box
// colliders. Parks are off-road. The client and the server build the same colliders from the
// same layout (generateGridCity is seeded), so they simulate the same streets.
import type { CityBox, CityLayout } from '../city/index.ts';
import { RAPIER } from './rapier.ts';

export interface CityColliders {
  /** True if this collider is off-road ground. */
  isOffroad(collider: RAPIER.Collider | null): boolean;
  dispose(): void;
}

/** `groundThickness`: thickness of the ground collider, top at y = 0. Unit: meters. */
export function addCityColliders(
  world: RAPIER.World,
  layout: CityLayout,
  groundThickness: number,
): CityColliders {
  const cuboid = (box: CityBox): RAPIER.Collider =>
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(box.width / 2, box.height / 2, box.depth / 2).setTranslation(
        box.x,
        box.y + box.height / 2,
        box.z,
      ),
    );
  const ground = world.createCollider(
    RAPIER.ColliderDesc.cuboid(
      layout.ground.width / 2,
      groundThickness / 2,
      layout.ground.depth / 2,
    ).setTranslation(0, -groundThickness / 2, 0),
  );
  const parks = layout.parks.map(cuboid);
  const colliders = [
    ground,
    ...parks,
    ...[...layout.blocks, ...layout.buildings, ...layout.walls].map(cuboid),
    ...[layout.speedRoad.road, ...layout.speedRoad.barriers].map(cuboid),
  ];
  const offroad = new Set(parks.map((collider) => collider.handle));
  return {
    isOffroad: (collider) => collider !== null && offroad.has(collider.handle),
    dispose() {
      for (const collider of colliders) world.removeCollider(collider, false);
    },
  };
}
