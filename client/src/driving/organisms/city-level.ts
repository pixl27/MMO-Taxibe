// Organism: a drivable generated city. Draws the layout in a few merged meshes and makes the
// ground, blocks, parks, buildings and walls solid with the shared box colliders (the server
// builds the same ones). Parks are off-road. A circle on the road marks each place's door
// (cooperative house, garage), in the place's color, and each way to the speed road and back.
import {
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  RingGeometry,
  type Material,
  type Scene,
} from 'three';
import { PLACE_IDS, type CityConfig, type CityLayout } from '@taxibe/shared';
import { addCityColliders, type RAPIER } from '@taxibe/shared/physics';
import { boxMesh } from '../atoms/box-mesh.ts';
import type { Level } from './level.ts';

export interface CityLevelOptions {
  /** Roof brightness compared to the walls (0 to 1). */
  readonly roofShade: number;
  /** Thickness of the ground collider. Unit: meters. */
  readonly colliderThickness: number;
  readonly doors: CityConfig['testCity']['doors'];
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
  // Apart from the city, so neither is drawn while the player is at the other
  const { road, verges, barriers, decor } = layout.speedRoad;
  const speedRoad = boxMesh([road, ...verges, ...barriers, ...decor], 1);
  speedRoad.receiveShadow = true;
  const meshes = [ground, solid, buildings, markings, speedRoad];
  const d = o.doors;
  const ringGeometry = new RingGeometry(d.ringRadius - d.ringWidth, d.ringRadius, d.ringSegments);
  ringGeometry.rotateX(-Math.PI / 2);
  const circles = [
    ...PLACE_IDS.map((id) => layout.places[id]).map(({ door, building }) => ({
      door,
      color: building.color,
    })),
    ...layout.portals,
  ];
  for (const { door, color } of circles) {
    const ring = new Mesh(ringGeometry, new MeshBasicMaterial({ color, side: DoubleSide }));
    ring.position.set(door[0], d.ringLift, door[1]); // road surface at y = 0
    meshes.push(ring);
  }
  object.add(...meshes);
  scene.add(object);

  const colliders = addCityColliders(world, layout, o.colliderThickness);

  return {
    object,
    isOffroad: colliders.isOffroad,
    dispose() {
      colliders.dispose();
      scene.remove(object);
      for (const mesh of meshes) {
        mesh.geometry.dispose(); // the rings share one geometry: disposing twice is harmless
        (mesh.material as Material).dispose();
      }
    },
  };
}
