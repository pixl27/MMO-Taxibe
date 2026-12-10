// Molecule: the materials of one skin, made on first use and shared by every vehicle part that
// uses the same slot (and side).
import type { Material, Side, Vector3 } from 'three';
import type { LiveryConfig, LiverySlot, Skin } from '@taxibe/shared';
import { createOutlineMaterial } from '../atoms/outline-material.ts';
import { createPbrMaterial } from '../atoms/pbr-material.ts';
import { createToonMaterial } from '../atoms/toon-material.ts';

export interface SkinMaterials {
  readonly id: string;
  /** Material for a slot, or undefined when the skin leaves that slot to the model. */
  slot(slot: LiverySlot, side: Side): Material | undefined;
  /** Outline material for a mesh with these units per meter, or undefined: no outline. */
  outline(unitsPerMeter: number): Material | undefined;
  dispose(): void;
}

/** Outline materials are shared between meshes whose scales round to the same value. */
const SCALE_KEY_DIGITS = 4;

export function createSkinMaterials(
  skin: Skin,
  sunDirection: Vector3,
  cfg: LiveryConfig,
): SkinMaterials {
  const made = new Map<string, Material>();
  const once = (key: string, make: () => Material): Material => {
    let material = made.get(key);
    if (!material) {
      material = make();
      made.set(key, material);
    }
    return material;
  };
  return {
    id: skin.id,
    slot(slot, side) {
      if (skin.shading === 'pbr') {
        const look = skin.slots[slot];
        return look && once(`${slot}/${side}`, () => createPbrMaterial(look, side));
      }
      const look = skin.slots[slot];
      return (
        look &&
        once(`${slot}/${side}`, () => createToonMaterial(look, skin, sunDirection, cfg.toon, side))
      );
    },
    outline(unitsPerMeter) {
      if (skin.shading !== 'toon' || !skin.outline || !cfg.outlines) return undefined;
      const { width, color } = skin.outline;
      return once(`outline/${unitsPerMeter.toFixed(SCALE_KEY_DIGITS)}`, () =>
        createOutlineMaterial(width, color, unitsPerMeter),
      );
    },
    dispose() {
      for (const material of made.values()) material.dispose();
      made.clear();
    },
  };
}
