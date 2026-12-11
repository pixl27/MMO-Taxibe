// Liveries (M19, client part): paints the player's vehicle with the chosen skin and runs the
// garage, a city place: stopping at its door offers the skins and opens the garage panel. The
// choice is kept in the browser for now.
import {
  cityConfig,
  cityOpened,
  createDoorWatch,
  garageDoorChanged,
  liveryConfig,
  renderConfig,
  skinApplied,
  skinSelectRequested,
  skinsOffered,
  skinSummary,
  vehicleSpawned,
  vehicleTelemetry,
  type DoorWatch,
} from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { playerVehicle } from '../driving/index.ts';
import { sunOffset } from '../render/index.ts';
import { SKINS } from './atoms/skin-data.ts';
import { createSkinMaterials, type SkinMaterials } from './molecules/skin-materials.ts';
import { createVehiclePainter, type VehiclePainter } from './organisms/vehicle-painter.ts';

let painter: VehiclePainter | undefined;
const materials = new Map<string, SkinMaterials>();
const offs: (() => void)[] = [];

// shortcut: the skin choice lives in this browser and every skin is free; move ownership and the
// choice to the server with the cosmetics store (M18) and accounts (rule 16).
function storedSkin(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage blocked (private mode): fall back to the default skin
  }
}

function storeSkin(key: string, id: string): void {
  try {
    localStorage.setItem(key, id);
  } catch {
    // storage blocked: the choice lasts until the page closes
  }
}

export default defineClientModule({
  id: 'livery',
  dependsOn: ['render', 'driving'],
  init(context) {
    const cfg = context.config.get(liveryConfig);
    const sun = sunOffset(context.config.get(renderConfig).sun).normalize();
    const known = (id: string | null): id is string => SKINS.some((skin) => skin.id === id);
    const stored = storedSkin(cfg.storageKey);
    let selected = known(stored) ? stored : cfg.defaultSkin;

    const materialsOf = (id: string): SkinMaterials => {
      let set = materials.get(id);
      if (!set) {
        const skin = SKINS.find((s) => s.id === id);
        if (!skin) throw new Error(`Unknown skin "${id}" (shared/data/livery/)`);
        set = createSkinMaterials(skin, sun, cfg);
        materials.set(id, set);
      }
      return set;
    };
    const apply = (): void => {
      if (!painter) return;
      painter.paint(materialsOf(selected));
      context.events.emit(skinApplied, { id: selected });
    };

    const doors = context.config.get(cityConfig).testCity.doors;
    let door: DoorWatch | undefined;
    offs.push(
      context.events.on(vehicleSpawned, () => {
        const vehicle = playerVehicle();
        if (!vehicle) return;
        painter?.dispose();
        painter = createVehiclePainter(vehicle.object, vehicle.spec.materialSlots ?? {});
        apply();
      }),
      context.events.on(skinSelectRequested, ({ id }) => {
        if (!known(id)) {
          context.logger.warn(`Unknown skin "${id}" requested`);
          return;
        }
        selected = id;
        storeSkin(cfg.storageKey, id);
        apply();
      }),
      context.events.on(cityOpened, ({ layout }) => {
        door = createDoorWatch(layout.places.garage.door, doors);
      }),
      context.events.on(vehicleTelemetry, ({ position, speedKmh }) => {
        const change = door?.update(position, speedKmh);
        if (change === 'entered') {
          context.events.emit(skinsOffered, { skins: SKINS.map(skinSummary), selected });
          context.events.emit(garageDoorChanged, true);
        }
        if (change === 'left') context.events.emit(garageDoorChanged, false);
      }),
    );
  },
  dispose() {
    for (const off of offs.splice(0)) off();
    painter?.dispose();
    painter = undefined;
    for (const set of materials.values()) set.dispose();
    materials.clear();
  },
});
