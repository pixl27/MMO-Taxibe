// Bus upkeep and shops (M10), client part: the garage (its door in the city and its inside, a
// level of its own) and the parts of the player's vehicle. The UI draws the shop over it. Online,
// garage visits are synced so a receveur sees the garage with their driver (garage-sync.ts).
// The vehicle's condition (fuel, tyres, brakes, engine heat) changes how it drives
// (vehicle-condition.ts).
import { cityConfig, drivingConfig, loopConfig, upkeepConfig, vehicleStats } from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { otherVehicle, playerVehicle } from '../driving/index.ts';
import { renderWorld } from '../render/index.ts';
import { GARAGE } from './atoms/garage-data.ts';
import { carSetup } from './atoms/part-data.ts';
import { createGarageInterior } from './organisms/garage-interior.ts';
import { createGarageSync, type GarageSync } from './organisms/garage-sync.ts';
import { createGarageVisit } from './organisms/garage-visit.ts';
import { createPartsShop, type PartsShop } from './organisms/parts-shop.ts';
import {
  createVehicleCondition,
  type VehicleConditionWatch,
} from './organisms/vehicle-condition.ts';

let shop: PartsShop | undefined;
let condition: VehicleConditionWatch | undefined;
let leaveGarage: (() => void) | undefined;
let sync: GarageSync | undefined;

export default defineClientModule({
  id: 'upkeep',
  // Skills first: their totals lower the wear (asked for once at init)
  dependsOn: ['render', 'driving', 'networking', 'skills'],
  init(context) {
    const driving = context.config.get(drivingConfig);
    const steps = context.config.get(loopConfig).fixedStepsPerSecond * driving.physics.substeps;
    const watch = (condition = createVehicleCondition(
      context.events,
      context.config.get(upkeepConfig).condition,
      context.config.get(cityConfig).testCity.doors,
    ));
    shop = createPartsShop({
      tune: (spec) => watch.tune(spec),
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
  frame(frameSeconds) {
    shop?.frame();
    condition?.frame(frameSeconds);
    sync?.frame();
  },
  dispose() {
    leaveGarage?.();
    leaveGarage = undefined;
    sync?.dispose();
    sync = undefined;
    shop?.dispose();
    shop = undefined;
    condition?.dispose();
    condition = undefined;
  },
});
