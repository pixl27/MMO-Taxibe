// Organism: every receveur drawn standing in their bus, from the synced `receveurs` entries and
// the buses' rendered poses. Stand-in figures (a capsule, until characters exist), all in one
// instanced mesh: one draw call whatever the number of buses (it grows when more are needed).
import {
  CapsuleGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  type Scene,
} from 'three';
import type { PoseFields, ReceveurConfig } from '@taxibe/shared';
import { busPointToWorld, busRotation } from '../../passengers/index.ts';

const UP = new Vector3(0, 1, 0);
const CAPSULE_SEGMENTS = 4;
const CAPSULE_RADIAL_SEGMENTS = 8;
const FIRST_CAPACITY = 8;

export interface FigurePlace {
  readonly bus: PoseFields;
  readonly x: number;
  /** Floor height in the bus's body frame. */
  readonly floorY: number;
  readonly z: number;
  readonly yaw: number;
}

export interface ReceveurFigures {
  /** Draws these figures this frame (the array may be reused by the caller). */
  update(places: readonly FigurePlace[]): void;
  dispose(): void;
}

export function createReceveurFigures(
  scene: Scene,
  figure: ReceveurConfig['figure'],
): ReceveurFigures {
  const radius = figure.radiusMeters;
  const geometry = new CapsuleGeometry(
    radius,
    Math.max(0, figure.heightMeters - radius * 2),
    CAPSULE_SEGMENTS,
    CAPSULE_RADIAL_SEGMENTS,
  );
  // The capsule is centred on its origin: lift it so its feet are on the floor
  geometry.translate(0, figure.heightMeters / 2, 0);
  const material = new MeshLambertMaterial({ color: new Color(figure.color) });
  const build = (capacity: number): InstancedMesh => {
    const built = new InstancedMesh(geometry, material, capacity);
    built.name = 'ReceveurFigures';
    built.castShadow = true;
    built.frustumCulled = false;
    built.count = 0;
    scene.add(built);
    return built;
  };
  let mesh = build(FIRST_CAPACITY);

  const matrix = new Matrix4();
  const position = new Vector3();
  const rotation = new Quaternion();
  const facing = new Quaternion();
  const scale = new Vector3(1, 1, 1);

  return {
    update(places) {
      if (places.length > mesh.instanceMatrix.count) {
        scene.remove(mesh);
        mesh.dispose();
        mesh = build(places.length * 2);
      }
      const count = places.length;
      for (let i = 0; i < count; i++) {
        const place = places[i]!;
        busPointToWorld(place.bus, place.x, place.floorY, place.z, rotation, position);
        busRotation(place.bus, rotation).multiply(facing.setFromAxisAngle(UP, place.yaw));
        mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      scene.remove(mesh);
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
