// The garage: its camera, its level built from the shipped data, going in and out, and a
// receveur seeing it with their driver.
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import {
  cityOpened,
  createEventBus,
  driveInputBlocked,
  garageChanged,
  garageDoorChanged,
  garageEnterRequested,
  garageLeaveRequested,
  garageWatched,
  GARAGE_SECTIONS,
  messageToServer,
  otherSkinApplied,
  PARTS_STATE_FIELD,
  ridingChanged,
  roomJoined,
  UPKEEP_MESSAGES,
  generateGridCity,
  skinApplied,
  vehicleTelemetry,
  type CityConfig,
  type VehicleTelemetry,
} from '@taxibe/shared';
import { describe, expect, it, vi } from 'vitest';
import cityJson from '../../../shared/config/client/city.json' with { type: 'json' };
import { GARAGE } from './atoms/garage-data.ts';
import { cameraPosition, dragged, glide, nearestTurn } from './atoms/orbit.ts';
import { createGarageInterior } from './organisms/garage-interior.ts';
import { createGarageSync } from './organisms/garage-sync.ts';
import { createGarageVisit } from './organisms/garage-visit.ts';

const { camera, size } = GARAGE;

describe('garage camera', () => {
  it('turns the short way and keeps its pitch limits when dragged', () => {
    expect(nearestTurn(0.1, 2 * Math.PI)).toBeCloseTo(0);
    expect(nearestTurn(-7, 0)).toBeCloseTo(-2 * Math.PI);
    const shot = camera.shots.engine;
    expect(dragged(shot, 0, 100_000, camera).pitch).toBe(camera.pitchMax);
    expect(dragged(shot, 0, -100_000, camera).pitch).toBe(camera.pitchMin);
    expect(glide(shot, camera.shots.aero, 1)).toEqual(camera.shots.aero);
  });

  it('stays in the room and out of the van, whatever the section and the drag', () => {
    const halfVan = { x: 1, z: 2.95 };
    for (const section of GARAGE_SECTIONS) {
      for (let dx = 0; dx < 1100; dx += 50) {
        const view = dragged(camera.shots[section], dx, 0, camera);
        const [x, y, z] = cameraPosition(view, size, camera);
        expect(Math.abs(x)).toBeLessThan(size[0] / 2);
        expect(Math.abs(z)).toBeLessThan(size[2] / 2);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(size[1]);
        const outside = Math.abs(x) > halfVan.x || Math.abs(z) > halfVan.z || y > 2.3;
        expect(outside, `${section} dragged ${dx}`).toBe(true);
      }
    }
  });
});

function fakeVan() {
  const van = new Group();
  const geometry = new BoxGeometry();
  const material = new MeshBasicMaterial();
  van.add(new Mesh(geometry, material));
  van.position.set(120, 0.12, -40);
  return { van, geometry, material };
}

describe('garage interior', () => {
  it('shows a copy of the van on the floor, and leaves the real one and its models alone', () => {
    const { van, geometry, material } = fakeVan();
    const disposed = vi.fn();
    geometry.addEventListener('dispose', disposed);
    material.addEventListener('dispose', disposed);
    const interior = createGarageInterior(GARAGE);
    const before = interior.scene.children.length;
    interior.setVehicle(van);
    interior.setVehicle(van); // repainted: replaces the copy
    expect(interior.scene.children).toHaveLength(before + 1);
    const copy = interior.scene.children.at(-1)!;
    expect(copy.position.toArray()).toEqual([0, 0.12, 0]);
    expect((copy.children[0] as Mesh).material).toBe(material);

    interior.show('brakes');
    for (let i = 0; i < 200; i++) interior.update(1 / 60);
    const goal = cameraPosition(camera.shots.brakes, size, camera);
    expect(interior.camera.position.distanceTo(new Vector3(...goal))).toBeLessThan(0.05);

    interior.dispose();
    expect(disposed).not.toHaveBeenCalled();
    expect(van.position.x).toBe(120);
  });
});

describe('going in and out', () => {
  it('only goes in at the door, holds the van meanwhile, and drops the level when leaving', () => {
    const events = createEventBus();
    const city = cityJson.testCity as unknown as CityConfig['testCity'];
    const layout = generateGridCity(city);
    const setView = vi.fn();
    const dispose = vi.fn();
    const setVehicle = vi.fn();
    const { van } = fakeVan();
    const stop = createGarageVisit({
      events,
      doors: city.doors,
      render: { setView },
      openInterior: () => ({ ...createGarageInterior(GARAGE), dispose, setVehicle }),
      vehicle: () => van,
      ridden: () => undefined,
    });
    const log: string[] = [];
    events.on(garageDoorChanged, (at) => log.push(`door ${at}`));
    events.on(garageChanged, (inside) => log.push(`inside ${inside}`));
    events.on(driveInputBlocked, (blocked) => log.push(`blocked ${blocked}`));
    const at = (x: number, z: number): void =>
      events.emit(vehicleTelemetry, {
        position: [x, 0, z],
        speedKmh: 0,
      } as unknown as VehicleTelemetry);
    const [x, z] = layout.places.garage.door;

    events.emit(cityOpened, { layout });
    at(x + 100, z);
    events.emit(garageEnterRequested, {});
    expect(log).toEqual(['inside false']);
    expect(setView).not.toHaveBeenCalled();

    log.length = 0;
    at(x, z);
    events.emit(garageEnterRequested, {});
    expect(log).toEqual(['door true', 'blocked true', 'inside true']);
    expect(setView).toHaveBeenCalledTimes(1);
    events.emit(skinApplied, { id: 'stock' });
    expect(setVehicle).toHaveBeenCalledTimes(2);

    log.length = 0;
    events.emit(garageLeaveRequested, {});
    events.emit(garageLeaveRequested, {});
    expect(log).toEqual(['blocked false', 'inside false']);
    expect(setView).toHaveBeenLastCalledWith(undefined);
    expect(dispose).toHaveBeenCalledTimes(1);
    stop();
  });
});

describe('the garage for a crew', () => {
  function joined() {
    const events = createEventBus();
    const visits = new Map<string, { inGarage: boolean }>();
    const sent: unknown[] = [];
    const watched: boolean[] = [];
    events.on(messageToServer, ({ type, payload }) => {
      if (type === UPKEEP_MESSAGES.garage) sent.push(payload);
    });
    events.on(garageWatched, (value) => watched.push(value));
    const sync = createGarageSync(events);
    events.emit(roomJoined, {
      roomId: 'room',
      sessionId: 'me',
      state: { [PARTS_STATE_FIELD]: visits },
    } as never);
    return { events, visits, sent, watched, sync };
  }

  it("tells the server about the driver's visits", () => {
    const s = joined();
    s.events.emit(garageChanged, true);
    s.events.emit(garageChanged, false);
    expect(s.sent).toEqual([{ inside: true }, { inside: false }]);
  });

  it("shows a rider the garage while their bus's driver is inside", () => {
    const s = joined();
    s.visits.set('driver', { inGarage: true });
    s.sync.frame(); // not riding yet
    s.events.emit(ridingChanged, { busId: 'driver' });
    expect(s.sync.ridden()).toBe('driver');
    s.sync.frame();
    s.sync.frame();
    s.visits.get('driver')!.inGarage = false;
    s.sync.frame();
    s.visits.get('driver')!.inGarage = true;
    s.sync.frame();
    s.events.emit(ridingChanged, null);
    s.sync.frame();
    expect(s.watched).toEqual([true, false, true, false]);
    s.sync.dispose();
  });

  it('shows the bus, repainted, without the shop or the controls, then the city again', () => {
    const events = createEventBus();
    const city = cityJson.testCity as unknown as CityConfig['testCity'];
    const setView = vi.fn();
    const setVehicle = vi.fn();
    const { van: bus } = fakeVan();
    const stop = createGarageVisit({
      events,
      doors: city.doors,
      render: { setView },
      openInterior: () => ({ ...createGarageInterior(GARAGE), setVehicle }),
      vehicle: () => undefined,
      ridden: () => bus,
    });
    const log: string[] = [];
    events.on(garageChanged, (inside) => log.push(`inside ${inside}`));
    events.on(driveInputBlocked, (blocked) => log.push(`blocked ${blocked}`));

    events.emit(garageWatched, true);
    expect(setView).toHaveBeenCalledTimes(1);
    expect(setVehicle).toHaveBeenLastCalledWith(bus);
    events.emit(otherSkinApplied, { sessionId: 'driver', id: 'stock' });
    expect(setVehicle).toHaveBeenCalledTimes(2);
    // The rider can't open the shop nor leave in the driver's place
    events.emit(garageEnterRequested, {});
    events.emit(garageLeaveRequested, {});
    expect(log).toEqual(['inside false']);
    events.emit(garageWatched, false);
    expect(setView).toHaveBeenLastCalledWith(undefined);
    expect(log).toEqual(['inside false']);
    stop();
  });
});
