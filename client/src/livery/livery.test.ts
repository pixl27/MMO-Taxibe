import { BoxGeometry, DoubleSide, FrontSide, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  createEventBus,
  LIVERIES_STATE_FIELD,
  LIVERY_MESSAGES,
  LIVERY_SLOTS,
  messageToServer,
  otherSkinApplied,
  ridingChanged,
  roomJoined,
  skinApplied,
  type LiveryConfig,
} from '@taxibe/shared';
import liveryJson from '../../../shared/config/client/livery.json';
import { SKINS } from './atoms/skin-data.ts';
import { createSkinMaterials, type SkinMaterials } from './molecules/skin-materials.ts';
import { createVehiclePainter, unitsPerMeter } from './organisms/vehicle-painter.ts';
import { createSyncedSkins } from './organisms/synced-skins.ts';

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

describe('synced skins', () => {
  function setup() {
    const events = createEventBus();
    const looks = new Map<string, { skin: string }>();
    const vehicles = new Map<string, Group>();
    const skins = new Map([
      ['red', fakeSkin()],
      ['blue', fakeSkin()],
    ]);
    const sent: unknown[] = [];
    const applied: string[] = [];
    events.on(messageToServer, ({ type, payload }) => {
      if (type === LIVERY_MESSAGES.skin) sent.push(payload);
    });
    events.on(otherSkinApplied, ({ sessionId, id }) => applied.push(`${sessionId}:${id}`));
    const synced = createSyncedSkins({
      events,
      materialsOf: (id) => skins.get(id),
      slots: () => ({}),
      vehicleOf: (id) => vehicles.get(id),
    });
    const van = (id: string): Mesh => {
      const root = new Group();
      const body = part('paint');
      root.add(body);
      vehicles.set(id, root);
      return body;
    };
    const join = (): void =>
      events.emit(roomJoined, {
        roomId: 'room',
        sessionId: 'me',
        state: { [LIVERIES_STATE_FIELD]: looks },
      } as never);
    return { events, looks, vehicles, skins, sent, applied, synced, van, join };
  }

  it("tells the server the player's skin when joining, picking one and driving again", () => {
    const s = setup();
    s.events.emit(skinApplied, { id: 'red' });
    expect(s.sent).toEqual([]); // offline
    s.join();
    s.events.emit(skinApplied, { id: 'blue' });
    s.events.emit(ridingChanged, { busId: 'bus' });
    s.events.emit(ridingChanged, null);
    expect(s.sent).toEqual([{ id: 'red' }, { id: 'blue' }, { id: 'blue' }]);
  });

  it('paints other vehicles in their synced skin, once per change', () => {
    const s = setup();
    s.join();
    const body = s.van('driver');
    const stock = body.material;
    s.looks.set('driver', { skin: 'red' });
    s.synced.frame();
    s.synced.frame();
    expect(body.material).toBe(s.skins.get('red')!.slot('paint', FrontSide));
    s.looks.set('driver', { skin: 'blue' });
    s.synced.frame();
    expect(body.material).toBe(s.skins.get('blue')!.slot('paint', FrontSide));
    expect(s.applied).toEqual(['driver:red', 'driver:blue']);
    // Gone from the state: the model's look again
    s.looks.delete('driver');
    s.synced.frame();
    expect(body.material).toBe(stock);
  });

  it('paints a rebuilt vehicle, and skips unknown skins and vehicles not drawn', () => {
    const s = setup();
    s.join();
    s.looks.set('driver', { skin: 'red' });
    s.looks.set('far', { skin: 'red' });
    s.looks.set('odd', { skin: 'gold' });
    s.van('odd');
    s.van('driver');
    s.synced.frame();
    const rebuilt = s.van('driver');
    s.synced.frame();
    expect(rebuilt.material).toBe(s.skins.get('red')!.slot('paint', FrontSide));
    expect(s.applied).toEqual(['driver:red', 'driver:red']);
  });
});
