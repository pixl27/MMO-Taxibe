// Organism: the other players' vehicles, drawn where the server (smoothed by Networking) puts
// them. Body model plus four still wheels at their resting place: no physics on this client.
// Each shows its player's name above the roof (dimmed while they're disconnected, hidden when
// far from the camera). Each is listed with otherVehicle() so liveries can paint it.
import { Group, type Camera, type Object3D, type Scene } from 'three';
import type { DrivingConfig, PlayerView, VehicleSpec } from '@taxibe/shared';
import { placeModel } from '../atoms/model.ts';
import { setOtherVehicle } from '../atoms/other-vehicles.ts';
import { createNameTag, type NameTag } from '../atoms/name-tag.ts';
import type { VehicleModels } from './vehicle.ts';

export interface RemoteVehicles {
  /** Places one vehicle per other player; removes those who left. */
  update(players: readonly PlayerView[]): void;
  dispose(): void;
}

interface RemoteVehicle {
  readonly object: Object3D;
  readonly name: string;
  readonly tag: NameTag;
}

export function createRemoteVehicles(
  scene: Scene,
  spec: VehicleSpec,
  models: VehicleModels,
  camera: Camera,
  tags: DrivingConfig['nameTags'],
): RemoteVehicles {
  const vehicles = new Map<string, RemoteVehicle>();
  const seen = new Set<string>();
  // Tags stay upright above the vehicle's position, whatever its rotation
  const tagHeight = spec.body.collisionCenter[1] + spec.body.collisionSize[1] / 2 + tags.aboveRoof;
  const maxDistanceSq = tags.maxDistance * tags.maxDistance;
  const w = spec.wheels;
  // Front left, front right, rear left, rear right (+X is the left side), like the physics body
  const mounts = [
    { x: w.trackHalfWidth, z: w.frontAxleZ, left: true },
    { x: -w.trackHalfWidth, z: w.frontAxleZ, left: false },
    { x: w.trackHalfWidth, z: w.rearAxleZ, left: true },
    { x: -w.trackHalfWidth, z: w.rearAxleZ, left: false },
  ];

  const buildBody = (): Object3D => {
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

  const build = (name: string): RemoteVehicle => {
    const tag = createNameTag(name, tags);
    scene.add(tag.sprite);
    return { object: buildBody(), name, tag };
  };

  const remove = (id: string): void => {
    const vehicle = vehicles.get(id);
    if (!vehicle) return;
    scene.remove(vehicle.object);
    scene.remove(vehicle.tag.sprite);
    setOtherVehicle(id, undefined);
    vehicle.tag.dispose();
    vehicles.delete(id);
  };

  return {
    update(players) {
      seen.clear();
      for (const player of players) {
        // Riders (e.g. a receveur) have no vehicle: their role's module draws them
        if (player.local || !player.hasVehicle) continue;
        seen.add(player.sessionId);
        let vehicle = vehicles.get(player.sessionId);
        if (vehicle && vehicle.name !== player.name) remove(player.sessionId);
        vehicle = vehicles.get(player.sessionId);
        if (!vehicle) {
          vehicles.set(player.sessionId, (vehicle = build(player.name)));
          setOtherVehicle(player.sessionId, vehicle.object);
        }
        vehicle.object.position.set(player.x, player.y, player.z);
        vehicle.object.quaternion.set(player.qx, player.qy, player.qz, player.qw);

        const { sprite } = vehicle.tag;
        sprite.position.set(player.x, player.y + tagHeight, player.z);
        sprite.visible = sprite.position.distanceToSquared(camera.position) <= maxDistanceSq;
        vehicle.tag.setConnected(player.connected);
      }
      for (const id of vehicles.keys()) if (!seen.has(id)) remove(id);
    },
    dispose() {
      for (const id of [...vehicles.keys()]) remove(id);
    },
  };
}
