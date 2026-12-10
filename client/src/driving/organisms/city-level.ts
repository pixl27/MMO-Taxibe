// Organism: a drivable generated city. Draws the layout in a few merged meshes and makes the
// ground, blocks, parks, buildings and walls solid with simple box colliders. Parks are off-road.
import { Group, Mesh, MeshLambertMaterial, PlaneGeometry, type Scene } from 'three';
import type { CityBox, CityLayout } from '@taxibe/shared';
import { boxMesh } from '../atoms/box-mesh.ts';
import { RAPIER } from '../atoms/physics.ts';
import type { Level } from './level.ts';

export interface CityLevelOptions {
  /** Roof brightness compared to the walls (0 to 1). */
  readonly roofShade: number;
  /** Thickness of the ground collider. Unit: meters. */
  readonly colliderThickness: number;
}

export function createCityLevel(
  layout: CityLayout,
  scene: Scene,
  world: RAPIER.World,
  o: CityLevelOptions,
): Level {
  const object = new Group();
  object.name = 'City';
  const ground = new Mesh(
    new PlaneGeometry(layout.ground.width, layout.ground.depth).rotateX(-Math.PI / 2),
    new MeshLambertMaterial({ color: layout.ground.color }),
  );
  ground.receiveShadow = true;
  const solid = boxMesh([...layout.blocks, ...layout.parks, ...layout.walls], o.roofShade);
  solid.receiveShadow = true;
  const buildings = boxMesh(layout.buildings, o.roofShade);
  buildings.castShadow = true;
  buildings.receiveShadow = true;
  const markings = boxMesh(layout.markings, 1);
  markings.receiveShadow = true;
  const meshes = [ground, solid, buildings, markings];
  object.add(...meshes);
  scene.add(object);

  const cuboid = (box: CityBox): RAPIER.Collider =>
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(box.width / 2, box.height / 2, box.depth / 2).setTranslation(
        box.x,
        box.y + box.height / 2,
        box.z,
      ),
    );
  const groundCollider = world.createCollider(
    RAPIER.ColliderDesc.cuboid(
      layout.ground.width / 2,
      o.colliderThickness / 2,
      layout.ground.depth / 2,
    ).setTranslation(0, -o.colliderThickness / 2, 0),
  );
  const parkColliders = layout.parks.map(cuboid);
  const colliders = [
    groundCollider,
    ...parkColliders,
    ...[...layout.blocks, ...layout.buildings, ...layout.walls].map(cuboid),
  ];
  const offroad = new Set(parkColliders.map((collider) => collider.handle));

  return {
    object,
    isOffroad: (collider) => collider !== null && offroad.has(collider.handle),
    dispose() {
      for (const collider of colliders) world.removeCollider(collider, false);
      scene.remove(object);
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh.material as MeshLambertMaterial).dispose();
      }
    },
  };
}
