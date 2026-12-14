// Tests of the bus interior editor's pure parts: floor geometry, the checks before saving, the
// editing document (operations, undo) and saving through the Studio's file API.
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { sharedPaths } from '@taxibe/shared/node';
import type { VehicleInterior } from '@taxibe/shared';
// A fixed copy of a van interior, so the tests don't change when someone edits the real one
import van from './fixtures/van-interior.json' with { type: 'json' };
import {
  connectedGroups,
  directionYaw,
  polygonsTouch,
  roundTo,
  snap,
  yawDirection,
} from './atoms/geometry.ts';
import { editorSettings } from './atoms/settings.ts';
import { checkInterior, type CheckOptions } from './molecules/checks.ts';
import { blankInterior, createInteriorDoc, ops, roundInterior } from './molecules/interior-doc.ts';
import { listVehicles, saveInterior } from './node/interior-files.ts';

const vanInterior = van as VehicleInterior;
const checks: CheckOptions = {
  reachMeters: 1.6,
  doorMaxDistanceFromFloor: 0.1,
  minSpotGap: 0.3,
  sameLevelHeight: 0.5,
};
const square = (x: number, z: number, size = 1): [number, number][] => [
  [x, z],
  [x + size, z],
  [x + size, z + size],
  [x, z + size],
];
const messages = (interior: VehicleInterior) =>
  checkInterior(interior, checks).map((p) => p.message);

describe('floor geometry', () => {
  it('snaps and rounds', () => {
    expect(snap(0.37, 0.05)).toBeCloseTo(0.35);
    expect(snap(0.37, 0)).toBe(0.37);
    expect(roundTo(0.1 + 0.2, 4)).toBe(0.3);
    expect(Object.is(roundTo(-0.00001, 3), 0)).toBe(true);
  });

  it('turns yaws into directions and back (0 forward, π/2 left)', () => {
    expect(yawDirection(0)[1]).toBeCloseTo(1);
    expect(yawDirection(Math.PI / 2)[0]).toBeCloseTo(1);
    expect(directionYaw(yawDirection(1.2))).toBeCloseTo(1.2);
  });

  it('finds which floors touch', () => {
    expect(polygonsTouch(square(0, 0), square(0.5, 0.5))).toBe(true); // overlap
    expect(polygonsTouch(square(0, 0), square(1, 0))).toBe(true); // shared edge
    expect(polygonsTouch(square(0, 0), square(3, 0))).toBe(false);
    expect(connectedGroups([square(0, 0), square(3, 0), square(1, 0)])).toEqual([[0, 2], [1]]);
  });
});

describe('checks before saving', () => {
  it('accepts the van as it is', () => {
    expect(messages(vanInterior)).toEqual([]);
  });

  it('finds a floor that does not touch the rest', () => {
    const interior = structuredClone(vanInterior);
    interior.walkable.push(square(5, 5));
    expect(messages(interior)).toContain("Floor 3 doesn't touch the rest of the floor");
  });

  it('finds a door away from the floor', () => {
    const interior = structuredClone(vanInterior);
    interior.doors[0]!.position = [-3, 0];
    expect(messages(interior)).toContain('Door "side" is not on the edge of the floor');
  });

  it('finds standing places off the floor, seats out of reach and overlapping spots', () => {
    const interior = structuredClone(vanInterior);
    interior.spots.push({ kind: 'stand', position: [0.75, 0.62, -2.6], yaw: 0 });
    interior.spots.push({ kind: 'seat', position: [-4, 0.95, 0], yaw: 0 });
    interior.spots.push({ kind: 'seat', position: [-0.15, 0.95, 0.9], yaw: 0 });
    const found = messages(interior);
    expect(found).toContain('Standing place #21 is not on the floor');
    expect(found.some((m) => m.startsWith('Seat #15 is out of'))).toBe(true);
    expect(found).toContain('Seat #1 and Seat #16 overlap');
  });

  it('asks for spots when there are none', () => {
    const interior = blankInterior('van', 0.6, editorSettings.newFloor as [number, number][]);
    expect(messages(interior)).toEqual(['Place at least one seat or standing place']);
  });
});

describe('the editing document', () => {
  it('undoes and redoes edits, and a whole drag in one step', () => {
    const doc = createInteriorDoc(vanInterior);
    doc.edit((d) => ops.addSpot(d, 'seat', [0, 0.95, 0], 0));
    expect(doc.interior.spots).toHaveLength(19);
    expect(doc.dirty).toBe(true);
    doc.beginDrag();
    doc.drag((d) => ops.moveTo(d, { kind: 'spot', index: 18 }, [0.1, 0.1]));
    doc.drag((d) => ops.moveTo(d, { kind: 'spot', index: 18 }, [0.2, 0.2]));
    expect(doc.interior.spots[18]!.position).toEqual([0.2, 0.95, 0.2]);
    doc.undo();
    expect(doc.interior.spots[18]!.position).toEqual([0, 0.95, 0]);
    doc.undo();
    expect(doc.interior.spots).toHaveLength(18);
    expect(doc.dirty).toBe(false);
    doc.redo();
    expect(doc.interior.spots).toHaveLength(19);
  });

  it('drops a selection that no longer exists', () => {
    const doc = createInteriorDoc(vanInterior);
    doc.select({ kind: 'spot', index: 17 });
    doc.edit((d) => ops.remove(d, { kind: 'spot', index: 17 }));
    expect(doc.selection).toBeUndefined();
  });

  it('reorders spots only among their kind (seats always fill first)', () => {
    const interior = structuredClone(vanInterior);
    // Spot 13 is the last seat; the next spot is a standing place, so it can't move later
    expect(ops.reorderSpot(interior, 13, 1)).toBe(13);
    expect(ops.reorderSpot(interior, 13, -1)).toBe(12);
    expect(interior.spots[12]!.position).toEqual(vanInterior.spots[13]!.position);
  });

  it('keeps floors at three points or more', () => {
    const interior = blankInterior('van', 0.6, editorSettings.newFloor as [number, number][]);
    const point = { kind: 'floor', index: 0, vertex: 0 } as const;
    expect(ops.remove(interior, point)).toBe(true);
    expect(ops.remove(interior, point)).toBe(false);
    expect(interior.walkable[0]).toHaveLength(3);
  });

  it('puts new doors on the nearest floor edge, facing out', () => {
    const interior = blankInterior('van', 0.6, square(-0.5, -1, 1));
    // The default door is on the right side (-X), the curb side in Madagascar
    expect(interior.doors[0]!.position[0]).toBeCloseTo(-0.5);
    expect(interior.doors[0]!.outward).toEqual([-1, -0]);
    const index = ops.addDoor(interior, [0.2, 0.4]);
    expect(interior.doors[index]).toMatchObject({ id: 'door-2', position: [0.2, 0] });
    expect(interior.doors[index]!.outward[1]).toBeCloseTo(1);
  });

  it('rounds numbers for saving', () => {
    const interior = structuredClone(vanInterior);
    interior.spots[0]!.position = [0.123456, 0.95, 1 / 3];
    expect(roundInterior(interior, 4).spots[0]!.position).toEqual([0.1235, 0.95, 0.3333]);
  });
});

describe('saving interiors', () => {
  let dataDir: string | undefined;
  afterEach(async () => {
    if (dataDir) await rm(dataDir, { recursive: true, force: true });
  });
  const copyData = async () => {
    dataDir = await mkdtemp(path.join(tmpdir(), 'studio-'));
    for (const module of ['vehicles', 'vehicle-interiors'])
      await cp(path.join(sharedPaths.data, module), path.join(dataDir, module), {
        recursive: true,
      });
    return dataDir;
  };

  it('lists vehicles with where their model sits', async () => {
    const data = await copyData();
    const vehicles = await listVehicles({ data });
    expect(vehicles).toContainEqual(
      expect.objectContaining({
        id: 'van',
        model: 'models/driving/van-body.glb',
        hasInterior: true,
      }),
    );
  });

  it('writes the saved van back byte for byte (formatted like the repo)', async () => {
    const data = await copyData();
    const file = path.join(data, 'vehicle-interiors', 'van.json');
    const before = await readFile(file, 'utf8');
    const current = JSON.parse(before) as unknown;
    expect(await saveInterior('van', current, { data })).toEqual({ ok: true });
    expect(await readFile(file, 'utf8')).toBe(before);
  });

  it('refuses invalid data, unknown vehicles and bad ids, and writes nothing', async () => {
    const data = await copyData();
    const file = path.join(data, 'vehicle-interiors', 'van.json');
    const before = await readFile(file, 'utf8');
    const broken = { ...vanInterior, spots: [] };
    expect((await saveInterior('van', broken, { data })).ok).toBe(false);
    expect(await saveInterior('bus', vanInterior, { data })).toEqual({
      ok: false,
      problems: ['there is no vehicle "bus"'],
    });
    expect((await saveInterior('../van', vanInterior, { data })).ok).toBe(false);
    expect(await readFile(file, 'utf8')).toBe(before);
  });
});
