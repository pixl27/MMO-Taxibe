// Organism: the stop signs of a route, a post with a plate each. Two instanced meshes, so two
// draw calls for any number of stops. The terminus plate has its own color.
import {
  BoxGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  type Scene,
} from 'three';
import type { CityStop, PassengersConfig } from '@taxibe/shared';

export interface StopSigns {
  dispose(): void;
}

export function createStopSigns(
  stops: readonly CityStop[],
  v: PassengersConfig['visuals'],
  groundY: number,
  scene: Scene,
): StopSigns {
  const postGeometry = new BoxGeometry(v.postWidth, v.signHeight, v.postWidth);
  const plateGeometry = new BoxGeometry(v.plateWidth, v.plateHeight, v.postWidth);
  const material = new MeshLambertMaterial();
  const posts = new InstancedMesh(postGeometry, material, stops.length);
  const plates = new InstancedMesh(plateGeometry, material, stops.length);
  const matrix = new Matrix4();
  const rotation = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const one = new Vector3(1, 1, 1);
  const postColor = new Color(v.postColor);
  stops.forEach((stop, k) => {
    // The plate faces the road, across the driving direction
    rotation.setFromAxisAngle(up, stop.yaw + Math.PI / 2);
    const [x, z] = stop.sign;
    matrix.compose(new Vector3(x, groundY + v.signHeight / 2, z), rotation, one);
    posts.setMatrixAt(k, matrix);
    posts.setColorAt(k, postColor);
    const plateY = groundY + v.signHeight - v.plateHeight / 2;
    matrix.compose(new Vector3(x, plateY, z), rotation, one);
    plates.setMatrixAt(k, matrix);
    plates.setColorAt(k, new Color(stop.number === 0 ? v.terminusColor : v.stopColor));
  });
  for (const mesh of [posts, plates]) {
    mesh.castShadow = true;
    scene.add(mesh);
  }
  return {
    dispose() {
      scene.remove(posts, plates);
      postGeometry.dispose();
      plateGeometry.dispose();
      material.dispose();
    },
  };
}
