// Organism: the stand-in cabin of every bus, drawn from its interior data until interior art
// exists: a seat (cushion and backrest, on a base) at each seat place and the walkable floor.
// Lit but glowing a little, so it reads in a dark van without extra lights. Instanced: one draw call
// for all seats, one for all bases, one per vehicle type for the floors.
import {
  BoxGeometry,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Scene,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PassengersConfig, PoseFields, VehicleInterior } from '@taxibe/shared';
import { cabinSeats, type CabinSeat } from '../molecules/cabin-seats.ts';

/** Instances made up front; a mesh is rebuilt twice as big when more are needed. */
const FIRST_SEATS = 64;
const FIRST_FLOORS = 8;
/** The base is narrower than the cushion, like a seat frame. */
const BASE_SHRINK = 0.8;

export interface CabinBus {
  readonly vehicleId: string;
  /** The bus's rendered pose. */
  readonly pose: PoseFields;
}

export interface BusCabins {
  /** Draws the cabins of these buses this frame. */
  update(buses: Iterable<CabinBus>): void;
  dispose(): void;
}

interface VehicleCabin {
  readonly seats: readonly CabinSeat[];
  floor: InstancedMesh | undefined;
}

export function createBusCabins(
  scene: Scene,
  cfg: PassengersConfig['cabin'],
  interiorOf: (vehicleId: string) => VehicleInterior | undefined,
  groundOf: (vehicleId: string) => number,
): BusCabins {
  const w = cfg.seatWidthMeters;
  const d = cfg.seatDepthMeters;
  // A seat with its origin at the top of the cushion, facing +Z: the backrest is behind (-Z)
  const seatGeometry = mergeGeometries([
    new BoxGeometry(w, cfg.cushionMeters, d).translate(0, -cfg.cushionMeters / 2, 0),
    new BoxGeometry(w, cfg.backHeightMeters, cfg.backThicknessMeters).translate(
      0,
      cfg.backHeightMeters / 2,
      -d / 2 + cfg.backThicknessMeters / 2,
    ),
  ]);
  // A unit base with its origin at its top, scaled to each seat's height
  const baseGeometry = new BoxGeometry(1, 1, 1).translate(0, -0.5, 0);
  // Lit, so edges show, but glowing a little (emissive) so the cabin reads in a dark van
  const material = (color: string) =>
    new MeshLambertMaterial({ color, emissive: color, emissiveIntensity: cfg.glow });
  const seatMaterial = material(cfg.seatColor);
  const baseMaterial = material(cfg.baseColor);
  const floorMaterial = material(cfg.floorColor);

  const build = (geometry: BufferGeometry, material: MeshLambertMaterial, capacity: number) => {
    const mesh: InstancedMesh = new InstancedMesh(geometry, material, capacity);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  };
  let seats = build(seatGeometry, seatMaterial, FIRST_SEATS);
  let bases = build(baseGeometry, baseMaterial, FIRST_SEATS);
  seats.name = 'CabinSeats';
  bases.name = 'CabinSeatBases';

  const cabins = new Map<string, VehicleCabin | undefined>();
  const cabinOf = (vehicleId: string): VehicleCabin | undefined => {
    if (cabins.has(vehicleId)) return cabins.get(vehicleId);
    const interior = interiorOf(vehicleId);
    let cabin: VehicleCabin | undefined;
    if (interior) {
      const ground = groundOf(vehicleId);
      const y = ground + interior.floorY + cfg.floorLiftMeters;
      const parts = interior.walkable.map((polygon) =>
        new ShapeGeometry(new Shape(polygon.map(([x, z]) => new Vector2(x, -z))))
          .rotateX(-Math.PI / 2)
          .translate(0, y, 0),
      );
      const floorGeometry = parts.length > 0 ? mergeGeometries(parts) : undefined;
      for (const part of parts) part.dispose();
      const floor = floorGeometry && build(floorGeometry, floorMaterial, FIRST_FLOORS);
      if (floor) floor.name = `CabinFloor:${vehicleId}`;
      cabin = { seats: cabinSeats(interior, ground, cfg.cushionMeters), floor };
    }
    cabins.set(vehicleId, cabin);
    return cabin;
  };

  const busMatrix = new Matrix4();
  const local = new Matrix4();
  const matrix = new Matrix4();
  const position = new Vector3();
  const rotation = new Quaternion();
  const facing = new Quaternion();
  const euler = new Euler();
  const one = new Vector3(1, 1, 1);
  const scale = new Vector3();
  const floorCounts = new Map<InstancedMesh, number>();

  const grow = (mesh: InstancedMesh, needed: number): InstancedMesh => {
    if (needed <= mesh.instanceMatrix.count) return mesh;
    const bigger = build(mesh.geometry, mesh.material as MeshLambertMaterial, needed * 2);
    bigger.name = mesh.name;
    scene.remove(mesh);
    mesh.dispose();
    return bigger;
  };

  return {
    update(buses) {
      let seatCount = 0;
      floorCounts.clear();
      for (const cabin of cabins.values()) if (cabin?.floor) floorCounts.set(cabin.floor, 0);
      for (const bus of buses) {
        const cabin = cabinOf(bus.vehicleId);
        if (!cabin) continue;
        const { pose } = bus;
        busMatrix.compose(
          position.set(pose.x, pose.y, pose.z),
          rotation.set(pose.qx, pose.qy, pose.qz, pose.qw),
          one,
        );
        if (cabin.floor) {
          const index = floorCounts.get(cabin.floor) ?? 0;
          if (index >= cabin.floor.instanceMatrix.count) {
            floorCounts.delete(cabin.floor);
            cabin.floor = grow(cabin.floor, index + 1);
          }
          cabin.floor.setMatrixAt(index, busMatrix);
          floorCounts.set(cabin.floor, index + 1);
        }
        seats = grow(seats, seatCount + cabin.seats.length);
        bases = grow(bases, seatCount + cabin.seats.length);
        for (const seat of cabin.seats) {
          facing.setFromEuler(euler.set(0, seat.yaw, 0));
          local.compose(position.set(seat.x, seat.y, seat.z), facing, one);
          seats.setMatrixAt(seatCount, matrix.multiplyMatrices(busMatrix, local));
          const baseTop = seat.y - cfg.cushionMeters;
          local.compose(
            position.set(seat.x, baseTop, seat.z),
            facing,
            scale.set(w * BASE_SHRINK, Math.max(seat.baseHeight, 1e-3), d * BASE_SHRINK),
          );
          bases.setMatrixAt(seatCount, matrix.multiplyMatrices(busMatrix, local));
          seatCount++;
        }
      }
      seats.count = seatCount;
      bases.count = seatCount;
      seats.instanceMatrix.needsUpdate = true;
      bases.instanceMatrix.needsUpdate = true;
      for (const [floor, count] of floorCounts) {
        floor.count = count;
        floor.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      scene.remove(seats, bases);
      seats.dispose();
      bases.dispose();
      for (const cabin of cabins.values()) {
        if (!cabin?.floor) continue;
        scene.remove(cabin.floor);
        cabin.floor.geometry.dispose();
        cabin.floor.dispose();
      }
      seatGeometry.dispose();
      baseGeometry.dispose();
      seatMaterial.dispose();
      baseMaterial.dispose();
      floorMaterial.dispose();
    },
  };
}
