// Organism: puts a skin on a vehicle. Each mesh keeps its model material; the skin replaces it
// slot by slot (slotOfMaterial), and toon skins add an outline copy of each painted mesh.
import { Mesh, type Material, type Object3D } from 'three';
import { slotOfMaterial, type LiverySlot } from '@taxibe/shared';
import type { SkinMaterials } from '../molecules/skin-materials.ts';

export interface VehiclePainter {
  paint(skin: SkinMaterials): void;
  /** Puts the model materials back and removes the outlines. */
  dispose(): void;
}

interface Part {
  readonly mesh: Mesh;
  readonly original: Material;
  readonly slot: LiverySlot | undefined;
  readonly unitsPerMeter: number;
}

/** Mesh units per meter, from the scales between the mesh and the vehicle root. */
export function unitsPerMeter(mesh: Object3D, root: Object3D): number {
  let scale = 1;
  for (let node: Object3D | null = mesh; node && node !== root; node = node.parent) {
    scale *= (node.scale.x + node.scale.y + node.scale.z) / 3;
  }
  return 1 / scale;
}

export function createVehiclePainter(
  root: Object3D,
  materialSlots: Readonly<Record<string, LiverySlot>>,
): VehiclePainter {
  const parts: Part[] = [];
  root.traverse((node) => {
    // glTF primitives load as one mesh each, so a mesh has a single material
    if (!(node instanceof Mesh) || Array.isArray(node.material)) return;
    const original = node.material as Material;
    parts.push({
      mesh: node,
      original,
      slot: slotOfMaterial(original.name, materialSlots),
      unitsPerMeter: unitsPerMeter(node, root),
    });
  });
  const outlines: Mesh[] = [];
  const clearOutlines = (): void => {
    for (const outline of outlines) outline.removeFromParent();
    outlines.length = 0;
  };

  return {
    paint(skin) {
      clearOutlines();
      for (const part of parts) {
        const material = part.slot && skin.slot(part.slot, part.original.side);
        part.mesh.material = material ?? part.original;
        const ink = material && skin.outline(part.unitsPerMeter);
        if (!ink) continue;
        const outline = new Mesh(part.mesh.geometry, ink);
        outline.name = 'livery-outline';
        outline.castShadow = false;
        outline.receiveShadow = false;
        part.mesh.add(outline);
        outlines.push(outline);
      }
    },
    dispose() {
      clearOutlines();
      for (const part of parts) part.mesh.material = part.original;
    },
  };
}
