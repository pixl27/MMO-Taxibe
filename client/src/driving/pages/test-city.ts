// Page: the test city. The driving template filled with a generated street grid
// (shared/config/client/city.json) and the van, dropped on a street of the city.
import { cityConfig, cityOpened, drivingConfig, generateGridCity } from '@taxibe/shared';
import type { GLTF } from '../../render/index.ts';
import { publicUrl } from '../atoms/asset-url.ts';
import { createPhysicsWorld, initPhysics, spawnPose } from '@taxibe/shared/physics';
import { vehicleSpec } from '../atoms/vehicle-data.ts';
import { createCityLevel } from '../organisms/city-level.ts';
import { createTravel } from '../organisms/travel.ts';
import { createDrivingScene, type DrivingScene } from '../templates/driving-scene.ts';
import type { PageContext } from './page-context.ts';

export async function openTestCity(context: PageContext): Promise<DrivingScene> {
  const cfg = context.config.get(drivingConfig);
  const city = context.config.get(cityConfig).testCity;
  const layout = generateGridCity(city);
  const spec = vehicleSpec(city.vehicleId);
  const load = (path: string): Promise<GLTF> => context.assets.load<GLTF>(publicUrl(path));
  const [, bodyModel, wheelModel] = await Promise.all([
    initPhysics(),
    load(spec.models.body),
    load(spec.models.wheel),
  ]);
  const scene = createDrivingScene({
    render: context.render,
    world: createPhysicsWorld(cfg.physics),
    events: context.events,
    cfg,
    level: (scene, world) =>
      createCityLevel(layout, scene, world, {
        roofShade: city.colors.roofShade,
        colliderThickness: city.colliderThickness,
        doors: city.doors,
      }),
    vehicle: {
      spec,
      models: { body: bodyModel, wheel: wheelModel },
      spawn: spawnPose(layout.spawn.position, layout.spawn.yaw),
    },
    // The server runs the same seeded city (server/src/driving)
    online: true,
  });
  const stopTravel = createTravel({
    events: context.events,
    portals: layout.portals,
    doors: city.doors,
    place: ({ position, yaw }) => scene.moveVehicle(spawnPose(position, yaw)),
  });
  context.events.emit(cityOpened, { layout });
  return {
    ...scene,
    dispose() {
      stopTravel();
      scene.dispose();
    },
  };
}
