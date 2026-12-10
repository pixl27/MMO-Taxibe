import { BoxGeometry, DoubleSide, FrontSide, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { LIVERY_SLOTS, type LiveryConfig } from '@taxibe/shared';
import liveryJson from '../../../shared/config/client/livery.json';
import { SKINS } from './atoms/skin-data.ts';
import { createSkinMaterials, type SkinMaterials } from './molecules/skin-materials.ts';
import { createVehiclePainter, unitsPerMeter } from './organisms/vehicle-painter.ts';

const cfg = liveryJson as LiveryConfig;
const sun = new Vector3(0, 1, 0);

function part(materialName: string, scale = 1): Mesh {
  const material = new MeshBasicMaterial();
  material.name = materialName;
  const mesh = new Mesh(new BoxGeometry(), material);
  mesh.scale.setScalar(scale);
  return mesh;
}

/** A skin that paints only `paint`, with an outline. */
function fakeSkin(): SkinMaterials {
  const paint = new MeshBasicMaterial();
  const ink = new MeshBasicMaterial();
  return {
    id: 'fake',
    slot: (slot) => (slot === 'paint' ? paint : undefined),
    outline: () => ink,
    dispose: () => undefined,
  };
}

describe('vehicle painter', () => {
  it('paints mapped slots, keeps the rest and outlines only painted parts', () => {
    const root = new Group();
    const body = part('paint');
    const tyre = part('SPR_Tire');
    root.add(body, tyre);
    const skin = fakeSkin();
    const painter = createVehiclePainter(root, { SPR_Tire: 'tire' });
    painter.paint(skin);
    expect(body.material).toBe(skin.slot('paint', FrontSide));
    expect((tyre.material as MeshBasicMaterial).name).toBe('SPR_Tire');
    expect(body.children.map((c) => c.name)).toEqual(['livery-outline']);
    expect(tyre.children).toHaveLength(0);
  });

  it('does not stack outlines when painting again, and restores the model on dispose', () => {
    const root = new Group();
    const body = part('paint');
    root.add(body);
    const original = body.material;
    const painter = createVehiclePainter(root, {});
    painter.paint(fakeSkin());
    painter.paint(fakeSkin());
    expect(body.children).toHaveLength(1);
    painter.dispose();
    expect(body.material).toBe(original);
    expect(body.children).toHaveLength(0);
  });

  it('converts meters to the units of scaled (quantized) meshes', () => {
    const root = new Group();
    const holder = new Group();
    holder.scale.setScalar(2);
    const mesh = part('paint', 0.5);
    holder.add(mesh);
    root.add(holder);
    expect(unitsPerMeter(mesh, root)).toBeCloseTo(1);
    mesh.scale.setScalar(0.001);
    expect(unitsPerMeter(mesh, root)).toBeCloseTo(500);
  });
});

describe('skins', () => {
  it('has the default skin', () => {
    expect(SKINS.map((skin) => skin.id)).toContain(cfg.defaultSkin);
  });

  it('builds a material for every slot of every skin, shared between parts', () => {
    for (const skin of SKINS) {
      const set = createSkinMaterials(skin, sun, cfg);
      for (const slot of LIVERY_SLOTS) {
        const material = set.slot(slot, DoubleSide);
        expect(material, `${skin.id}/${slot}`).toBeDefined();
        expect(set.slot(slot, DoubleSide)).toBe(material);
      }
      const hasOutline = skin.shading === 'toon' && skin.outline !== null;
      expect(set.outline(1) !== undefined).toBe(hasOutline && cfg.outlines);
      set.dispose();
    }
  });
});
