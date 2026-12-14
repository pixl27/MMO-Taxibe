// Bus upkeep and shops (M10), client part: the garage (its door in the city and its inside, a
// level of its own) and the parts of the player's vehicle. The UI draws the shop over it. Online,
// garage visits are synced so a receveur sees the garage with their driver (garage-sync.ts).
import { cityConfig, drivingConfig, loopConfig, vehicleStats } from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { otherVehicle, playerVehicle } from '../driving/index.ts';
import { renderWorld } from '../render/index.ts';
import { GARAGE } from './atoms/garage-data.ts';
import { carSetup } from './atoms/part-data.ts';
import { createGarageInterior } from './organisms/garage-interior.ts';
import { createGarageSync, type GarageSync } from './organisms/garage-sync.ts';
import { createGarageVisit } from './organisms/garage-visit.ts';
import { createPartsShop, type PartsShop } from './organisms/parts-shop.ts';

let shop: PartsShop | undefined;
let leaveGarage: (() => void) | undefined;
let sync: GarageSync | undefined;

export default defineClientModule({
  id: 'upkeep',
  dependsOn: ['render', 'driving', 'networking'],
  init(context) {
    const driving = context.config.get(drivingConfig);
    const steps = context.config.get(loopConfig).fixedStepsPerSecond * driving.physics.substeps;
    shop = createPartsShop({
      events: context.events,
      setupOf: carSetup,
      baseSpec: () => playerVehicle()?.spec,
      stats: (spec) => vehicleStats(spec, driving, 1 / steps),
    });
    const garageSync = (sync = createGarageSync(context.events));
    leaveGarage = createGarageVisit({
      events: context.events,
      doors: context.config.get(cityConfig).testCity.doors,
      render: renderWorld(),
      openInterior: () => createGarageInterior(GARAGE),
      vehicle: () => playerVehicle()?.object,
      ridden: () => {
        const busId = garageSync.ridden();
        return busId === '' ? undefined : otherVehicle(busId);
      },
    });
  },
  frame() {
    shop?.frame();
    sync?.frame();
  },
  dispose() {
    leaveGarage?.();
    leaveGarage = undefined;
    sync?.dispose();
    sync = undefined;
    shop?.dispose();
    shop = undefined;
  },
});
