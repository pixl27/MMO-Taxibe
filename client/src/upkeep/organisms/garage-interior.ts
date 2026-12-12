// Organism: the inside of the garage, a small level of its own drawn instead of the city: the
// room from data (two draw calls plus the lamps), its lights, a copy of the player's vehicle and
// a camera that orbits it. The copy shares models and paint with the real vehicle, which stays
// parked at the door.
import {
  Color,
  CylinderGeometry,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  Scene,
  Float32BufferAttribute,
  type Material,
  type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GarageLevel, GarageSection } from '@taxibe/shared';
import { boxMesh } from '../../driving/index.ts';
import type { RenderView } from '../../render/index.ts';
import { cameraPosition, dragged, glide, type Shot } from '../atoms/orbit.ts';

export interface GarageInterior extends RenderView {
  /** Shows the vehicle as it looks now (again after a repaint). */
  setVehicle(vehicle: Object3D): void;
  /** Glides to a section's view. */
  show(section: GarageSection): void;
  /** Unit: CSS pixels dragged. */
  look(dx: number, dy: number): void;
  dispose(): void;
}

const CYLINDER_SIDES = 18;

function cylinderMesh(cylinders: GarageLevel['cylinders']): Mesh {
  const color = new Color();
  const parts = cylinders.map((c) => {
    const geometry = new CylinderGeometry(c.radius, c.radius, c.height, CYLINDER_SIDES);
    geometry.translate(c.x, c.y + c.height / 2, c.z);
    color.set(c.color);
    const { count } = geometry.getAttribute('position');
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    return geometry;
  });
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return new Mesh(merged, new MeshLambertMaterial({ vertexColors: true }));
}

export function createGarageInterior(level: GarageLevel): GarageInterior {
  const scene = new Scene();
  scene.background = new Color(level.background);
  const room = boxMesh(level.boxes, 1);
  const lamps = boxMesh(level.lamps, 1);
  (lamps.material as Material).dispose();
  lamps.material = new MeshBasicMaterial({ vertexColors: true }); // glows: no light needed
  const meshes = [room, lamps, cylinderMesh(level.cylinders)];
  scene.add(...meshes);

  const { ambient, directional } = level.lights;
  scene.add(new HemisphereLight(ambient.skyColor, ambient.groundColor, ambient.intensity));
  for (const light of directional) {
    const sun = new DirectionalLight(light.color, light.intensity);
    sun.position.set(...light.position);
    scene.add(sun);
  }

  const cfg = level.camera;
  const camera = new PerspectiveCamera(cfg.fovDegrees, 1, cfg.near, cfg.far);
  let goal: Shot = cfg.shots.engine;
  // Starts wide, then moves in
  let view: Shot = cfg.shots.skins;
  let vehicle: Object3D | undefined;

  return {
    scene,
    camera,
    update(frameSeconds) {
      view = glide(view, goal, 1 - Math.exp(-cfg.smoothing * frameSeconds));
      camera.position.set(...cameraPosition(view, level.size, cfg));
      camera.lookAt(...view.target);
    },
    setVehicle(source) {
      vehicle?.removeFromParent();
      vehicle = source.clone(true);
      // Level on the garage floor, at its height above the road (also y = 0)
      vehicle.position.set(0, source.position.y, 0);
      vehicle.quaternion.identity();
      vehicle.visible = true;
      scene.add(vehicle);
    },
    show(section) {
      goal = cfg.shots[section];
    },
    look(dx, dy) {
      goal = dragged(goal, dx, dy, cfg);
    },
    dispose() {
      // Only what was made here: the vehicle copy shares its models with the real one
      vehicle?.removeFromParent();
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh.material as Material).dispose();
      }
    },
  };
}
