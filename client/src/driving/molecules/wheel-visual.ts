// Molecule: one visible wheel. Follows the physics wheel: suspension travel, steering and spin.
// Hierarchy: mount (position, steering) > spinner (rolling) > model (flipped on the right side).
import { Group, type Object3D } from 'three';
import type { RAPIER } from '@taxibe/shared/physics';

export interface WheelVisual {
  readonly object: Object3D;
  /** Copies the state of wheel `index` of the controller. */
  update(controller: RAPIER.DynamicRayCastVehicleController, index: number): void;
}

export function createWheelVisual(model: Object3D, leftSide: boolean): WheelVisual {
  const mount = new Group();
  const spinner = new Group();
  // The model is a left-side wheel; on the right side its rim must face outwards
  if (!leftSide) model.rotation.y = Math.PI;
  spinner.add(model);
  mount.add(spinner);
  return {
    object: mount,
    update(controller, index) {
      const connection = controller.wheelChassisConnectionPointCs(index);
      const length = controller.wheelSuspensionLength(index) ?? 0;
      if (connection) mount.position.set(connection.x, connection.y - length, connection.z);
      mount.rotation.y = controller.wheelSteering(index) ?? 0;
      spinner.rotation.x = controller.wheelRotation(index) ?? 0;
    },
  };
}
