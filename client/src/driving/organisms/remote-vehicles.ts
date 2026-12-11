// Organism: the other players' vehicles, drawn where the server (smoothed by Networking) puts
// them. Body model plus four still wheels at their resting place: no physics on this client.
// shortcut: remote vans keep the model's stock look and show no name; add skins and name tags
// when liveries are synced (M19) and the HUD gets world labels.
import { Group, type Object3D, type Scene } from 'three';
import type { PlayerView, VehicleSpec } from '@taxibe/shared';
import { placeModel } from '../atoms/model.ts';
import type { VehicleModels } from './vehicle.ts';

export interface RemoteVehicles {
  /** Places one vehicle per other player; removes those who left. */
  update(players: readonly PlayerView[]): void;
  dispose(): void;
}

export function createRemoteVehicles(
  scene: Scene,
  spec: VehicleSpec,
  models: VehicleModels,
): RemoteVehicles {
  const vehicles = new Map<string, Object3D>();
  const seen = new Set<string>();
  const w = spec.wheels;
  // Front left, front right, rear left, rear right (+X is the left side), like the physics body
  const mounts = [
    { x: w.trackHalfWidth, z: w.frontAxleZ, left: true },
    { x: -w.trackHalfWidth, z: w.frontAxleZ, left: false },
    { x: w.trackHalfWidth, z: w.rearAxleZ, left: true },
    { x: -w.trackHalfWidth, z: w.rearAxleZ, left: false },
  ];

  const build = (): Object3D => {
    const object = new Group();
    object.name = 'RemoteVehicle';
    const body = placeModel(models.body, { cast: true, receive: true });
    body.position.y = spec.bodyOffsetY;
    object.add(body);
    for (const mount of mounts) {
      const wheel = placeModel(models.wheel, { cast: true, receive: false });
      // The model is a left-side wheel; on the right side its rim must face outwards
      if (!mount.left) wheel.rotation.y = Math.PI;
      wheel.position.set(mount.x, w.mountY - w.suspensionRest, mount.z);
      object.add(wheel);
    }
    scene.add(object);
    return object;
  };

  const remove = (id: string): void => {
    const object = vehicles.get(id);
    if (!object) return;
    scene.remove(object);
    vehicles.delete(id);
  };

  return {
    update(players) {
      seen.clear();
      for (const player of players) {
        if (player.local) continue;
        seen.add(player.sessionId);
        let object = vehicles.get(player.sessionId);
        if (!object) vehicles.set(player.sessionId, (object = build()));
        object.position.set(player.x, player.y, player.z);
        object.quaternion.set(player.qx, player.qy, player.qz, player.qw);
      }
      for (const id of vehicles.keys()) if (!seen.has(id)) remove(id);
    },
    dispose() {
      for (const id of [...vehicles.keys()]) remove(id);
    },
  };
}
