// Atom: where the mouse points on a horizontal plane (the floor, or a seat's height), and what
// pickable marker it is over.
import { Plane, Raycaster, Vector2, Vector3, type Camera, type Object3D } from 'three';
import type { FloorPoint } from '@taxibe/shared';

const raycaster = new Raycaster();
const ndc = new Vector2();
const plane = new Plane(new Vector3(0, 1, 0), 0);
const hit = new Vector3();

function aim(event: PointerEvent | MouseEvent, element: HTMLElement, camera: Camera): void {
  const rect = element.getBoundingClientRect();
  ndc.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(ndc, camera);
}

/** The [x, z] point under the mouse on the plane at height y, if the view ray meets it. */
export function pointOnPlane(
  event: PointerEvent | MouseEvent,
  element: HTMLElement,
  camera: Camera,
  y: number,
): FloorPoint | undefined {
  aim(event, element, camera);
  plane.constant = -y;
  return raycaster.ray.intersectPlane(plane, hit) ? [hit.x, hit.z] : undefined;
}

/** The objects under the mouse among `targets` (and their children), nearest first. */
export function objectsUnder(
  event: PointerEvent | MouseEvent,
  element: HTMLElement,
  camera: Camera,
  targets: readonly Object3D[],
): Object3D[] {
  aim(event, element, camera);
  return raycaster.intersectObjects(targets as Object3D[], true).map((hit) => hit.object);
}
