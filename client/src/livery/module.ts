// Liveries (M19, client part): paints the player's vehicle with the chosen skin, and offers the
// skins when the player enters the garage (M10). The choice is kept in the browser for now; online,
// the server syncs it so other players' vehicles are painted too (organisms/synced-skins.ts).
import {
  garageChanged,
  liveryConfig,
  renderConfig,
  skinApplied,
  skinSelectRequested,
  skinsOffered,
  skinSummary,
  vehicleSpawned,
} from '@taxibe/shared';
import { defineClientModule } from '../core/index.ts';
import { otherVehicle, playerVehicle } from '../driving/index.ts';
import { sunOffset } from '../render/index.ts';
import { SKINS } from './atoms/skin-data.ts';
import { createSkinMaterials, type SkinMaterials } from './molecules/skin-materials.ts';
import { createSyncedSkins, type SyncedSkins } from './organisms/synced-skins.ts';
import { createVehiclePainter, type VehiclePainter } from './organisms/vehicle-painter.ts';

let painter: VehiclePainter | undefined;
let synced: SyncedSkins | undefined;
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
  dependsOn: ['render', 'driving', 'networking'],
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

    synced = createSyncedSkins({
      events: context.events,
      materialsOf: (id) => (known(id) ? materialsOf(id) : undefined),
      slots: () => playerVehicle()?.spec.materialSlots ?? {},
      vehicleOf: otherVehicle,
    });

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
      context.events.on(garageChanged, (inside) => {
        if (inside) context.events.emit(skinsOffered, { skins: SKINS.map(skinSummary), selected });
      }),
    );
  },
  frame() {
    synced?.frame();
  },
  dispose() {
    for (const off of offs.splice(0)) off();
    synced?.dispose();
    synced = undefined;
    painter?.dispose();
    painter = undefined;
    for (const set of materials.values()) set.dispose();
    materials.clear();
  },
});
