// Page: the test track. The driving template filled with real content: the simple road level
// from the Godot prototype, the van, and the spawn point from shared/config/client/driving.json.
import { drivingConfig } from '@taxibe/shared';
import type { GLTF } from '../../render/index.ts';
import { publicUrl } from '../atoms/asset-url.ts';
import { createPhysicsWorld, initPhysics, spawnPose } from '@taxibe/shared/physics';
import { vehicleSpec } from '../atoms/vehicle-data.ts';
import { createLevel } from '../organisms/level.ts';
import { createDrivingScene, type DrivingScene } from '../templates/driving-scene.ts';
import type { PageContext } from './page-context.ts';

export async function openTestTrack(context: PageContext): Promise<DrivingScene> {
  const cfg = context.config.get(drivingConfig);
  const track = cfg.testTrack;
  const spec = vehicleSpec(track.vehicleId);
  const load = (path: string): Promise<GLTF> => context.assets.load<GLTF>(publicUrl(path));
  const [, levelModel, bodyModel, wheelModel] = await Promise.all([
    initPhysics(),
    load(track.levelUrl),
    load(spec.models.body),
    load(spec.models.wheel),
  ]);
  return createDrivingScene({
    render: context.render,
    world: createPhysicsWorld(cfg.physics),
    events: context.events,
    cfg,
    level: (scene, world) => createLevel(levelModel, scene, world, track.offroadMeshPrefixes),
    vehicle: {
      spec,
      models: { body: bodyModel, wheel: wheelModel },
      spawn: spawnPose(track.spawnPosition, track.spawnYaw),
    },
    // The server only runs the test city
    online: false,
  });
}
