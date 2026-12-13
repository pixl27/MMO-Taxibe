// Atom: the other players' visible vehicles by their driver's session id, for modules that change
// how they look (liveries) or show one elsewhere (the garage, for its crew). A vehicle can be
// rebuilt (same session, new object): compare objects, don't keep them.
import type { Object3D } from 'three';

const vehicles = new Map<string, Object3D>();

/** Another player's visible vehicle (body and wheel models), or undefined while not drawn. */
export function otherVehicle(sessionId: string): Object3D | undefined {
  return vehicles.get(sessionId);
}

/** Called by the remote vehicles only. */
export function setOtherVehicle(sessionId: string, object: Object3D | undefined): void {
  if (object) vehicles.set(sessionId, object);
  else vehicles.delete(sessionId);
}
