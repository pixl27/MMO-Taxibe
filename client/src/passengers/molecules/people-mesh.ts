// Molecule: many stand-in people in one pose, as one instanced mesh (one draw call): the body
// (person-geometry), each person's look (person-look) in per-instance attributes, and the
// material that colors and sways them (person-material). It grows (twice as big) when more
// people show. Used for riders (standing and seated) and for people at stops.
import { Color, InstancedMesh, Matrix4, Vector3, type Quaternion, type Scene } from 'three';
import type { MeshBasicNodeMaterial } from 'three/webgpu';
import type { PassengersConfig } from '@taxibe/shared';
import { headTop, personGeometry, type PersonPose } from '../atoms/person-geometry.ts';
import type { PersonLook } from '../atoms/person-look.ts';
import {
  createPersonAttributes,
  createPersonMaterial,
  type PersonAttributes,
} from '../atoms/person-material.ts';

export interface PeopleMesh {
  /** The mesh drawn now (replaced when it grows). */
  readonly mesh: InstancedMesh;
  /** Top of the head above a person's origin, before their height factor. Unit: meters. */
  readonly headTop: number;
  /** Makes room for `count` people (call before set()). */
  reserve(count: number): void;
  /** Places person `index`: origin, facing (rotation) and look. */
  set(index: number, position: Vector3, rotation: Quaternion, look: PersonLook): void;
  /** Draws the first `count` people this frame. */
  show(count: number): void;
  dispose(): void;
}

export function createPeopleMesh(
  scene: Scene,
  people: PassengersConfig['people'],
  pose: PersonPose,
  name: string,
  capacity: number,
): PeopleMesh {
  const geometry = personGeometry(people.body, pose);
  const top = headTop(people.body, pose);
  const linear = new Map<string, Color>();
  const colorOf = (hex: string): Color => {
    let color = linear.get(hex);
    if (!color) linear.set(hex, (color = new Color(hex)));
    return color;
  };
  let attributes: PersonAttributes;
  let material: MeshBasicNodeMaterial;
  let mesh: InstancedMesh;
  const build = (size: number): void => {
    attributes = createPersonAttributes(size);
    material = createPersonMaterial(people, attributes, top);
    mesh = new InstancedMesh(geometry, material, size);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
  };
  build(capacity);

  const matrix = new Matrix4();
  const scale = new Vector3();
  const write = (attribute: PersonAttributes['skin'], index: number, hex: string): void => {
    const c = colorOf(hex);
    attribute.setXYZ(index, c.r, c.g, c.b);
  };

  return {
    get mesh() {
      return mesh;
    },
    headTop: top,
    reserve(count) {
      if (count <= mesh.instanceMatrix.count) return;
      scene.remove(mesh);
      mesh.dispose();
      material.dispose();
      build(count * 2);
    },
    set(index, position, rotation, look) {
      mesh.setMatrixAt(index, matrix.compose(position, rotation, scale.setScalar(look.scale)));
      write(attributes.skin, index, look.skin);
      write(attributes.shirt, index, look.shirt);
      write(attributes.pants, index, look.pants);
      attributes.phase.setX(index, look.phase);
    },
    show(count) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      for (const attribute of Object.values(attributes)) attribute.needsUpdate = true;
    },
    dispose() {
      scene.remove(mesh);
      mesh.dispose();
      material.dispose();
      geometry.dispose();
    },
  };
}
