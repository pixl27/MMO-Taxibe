import {
  cityOpened,
  createEventBus,
  garageChanged,
  playerVehicleTuned,
  refuelRequested,
  repairRequested,
  serviceRefused,
  vehicleConditionChanged,
  vehicleTelemetry,
  type CityConfig,
  type CityLayout,
  type ConditionView,
  type UpkeepConfig,
  type VehicleSpec,
  type VehicleTelemetry,
} from '@taxibe/shared';
import { describe, expect, it } from 'vitest';
import cityJson from '../../../shared/config/client/city.json';
import upkeepJson from '../../../shared/config/client/upkeep.json';
import vanJson from '../../../shared/data/vehicles/van.json';
import { createVehicleCondition } from './organisms/vehicle-condition.ts';

const cfg = (upkeepJson as UpkeepConfig).condition;
const doors = (cityJson as unknown as CityConfig).testCity.doors;
const van = vanJson as unknown as VehicleSpec;
const STATION: [number, number] = [100, 0];
const flatOut = {
  speedKmh: 20,
  load: 1,
  brake: 0,
  skid: 0.5,
  position: [0, 0, 50],
} as unknown as VehicleTelemetry;

function setup() {
  const events = createEventBus();
  const watch = createVehicleCondition(events, cfg, doors);
  const seen = {
    spec: undefined as VehicleSpec | undefined,
    view: undefined as ConditionView | undefined,
    refused: [] as string[],
  };
  events.on(playerVehicleTuned, (tuned) => (seen.spec = tuned.spec));
  events.on(vehicleConditionChanged, (next) => (seen.view = next));
  events.on(serviceRefused, ({ reason }) => seen.refused.push(reason));
  events.emit(cityOpened, {
    layout: { places: { fuelStation: { door: STATION } } } as unknown as CityLayout,
  });
  watch.tune(van);
  return { events, watch, seen };
}

describe('vehicle condition on the client (offline)', () => {
  it('runs dry and retunes the vehicle weaker; the station fills it, only there', () => {
    const { events, watch, seen } = setup();
    expect(seen.spec).toBe(van);
    events.emit(vehicleTelemetry, flatOut);
    for (let i = 0; i < 60 * 60 * 3; i++) watch.frame(1 / 2);
    expect(seen.view!.fuel).toBe(0);
    expect(seen.view!.warnings).toContain('fuel');
    expect(seen.view!.refuel.price).toBeGreaterThan(0);
    expect(seen.spec!.performance.engineForce).toBeLessThan(van.performance.engineForce);

    events.emit(refuelRequested, {});
    expect(seen.refused).toEqual(['notAtStation']);
    events.emit(vehicleTelemetry, {
      ...flatOut,
      speedKmh: 0,
      position: [STATION[0], 0, STATION[1]],
    });
    events.emit(refuelRequested, {});
    watch.frame(0);
    expect(seen.view!.fuel).toBe(1);
    expect(seen.spec!.performance.engineForce).toBe(van.performance.engineForce);
  });

  it('repairs in the garage only; the garage alone fixes nothing', () => {
    const { events, watch, seen } = setup();
    events.emit(vehicleTelemetry, flatOut);
    for (let i = 0; i < 60 * 20; i++) watch.frame(1 / 2);
    const worn = seen.view!.tyreWear;
    expect(worn).toBeGreaterThan(0);
    expect(seen.view!.repairs.tyres).toBeGreaterThan(0);
    events.emit(repairRequested, { kind: 'tyres' });
    expect(seen.refused).toEqual(['notInGarage']);
    events.emit(garageChanged, true);
    watch.frame(1);
    expect(seen.view!.tyreWear).toBe(worn);
    events.emit(repairRequested, { kind: 'tyres' });
    watch.frame(0);
    expect(seen.view!.tyreWear).toBe(0);
    expect(seen.view!.repairs.tyres).toBe(0);
  });
});
