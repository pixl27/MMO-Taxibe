// Page: the test track. The driving template filled with real content: the simple road level
// from the Godot prototype, the van, and the spawn point from shared/config/client/driving.json.
import { drivingConfig, type ConfigReader, type EventBus } from '@taxibe/shared';
import type { AssetLoader } from '../../core/index.ts';
import type { GLTF, RenderWorld } from '../../render/index.ts';
import { publicUrl } from '../atoms/asset-url.ts';
import { createPhysicsWorld, initPhysics } from '../atoms/physics.ts';
import { vehicleSpec } from '../atoms/vehicle-data.ts';
import { spawnPose } from '../organisms/vehicle.ts';
import { createDrivingScene, type DrivingScene } from '../templates/driving-scene.ts';

export interface PageContext {
  readonly config: ConfigReader;
  readonly assets: AssetLoader;
  readonly events: EventBus;
  readonly render: RenderWorld;
}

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
    level: { model: levelModel, offroadPrefixes: track.offroadMeshPrefixes },
    vehicle: {
      spec,
      models: { body: bodyModel, wheel: wheelModel },
      spawn: spawnPose(track.spawnPosition, track.spawnYaw),
    },
  });
}
