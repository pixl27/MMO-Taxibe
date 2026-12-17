// Organism: the riders of every bus, drawn on their places (seated or standing) for every player
// as low-poly stand-in people (one instanced mesh per pose for all buses: two draw calls), each
// looking as their id says. Optional extras for the receveur: an outline around one rider (a
// slightly larger copy drawn inside out, cheap enough for low-end phones) and a marker over the
// unpaid riders of one bus (one more instanced mesh). Picking uses three.js rays on both meshes.
import {
  BackSide,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  Quaternion,
  Vector3,
  type Raycaster,
  type Scene,
} from 'three';
import type { PassengersConfig } from '@taxibe/shared';
import { busPointToWorld, busRotation } from '../atoms/bus-frame.ts';
import type { RiderDrawing } from '../atoms/drawn-riders.ts';
import { personLook, type PersonLook } from '../atoms/person-look.ts';
import type { RiderPlace } from '../molecules/rider-places.ts';
import { createPeopleMesh, type PeopleMesh } from '../molecules/people-mesh.ts';

const UP = new Vector3(0, 1, 0);
/** Instances made up front; a mesh is rebuilt twice as big when more riders show. */
const FIRST_CAPACITY = 32;
/** Looks remembered past this many riders drawn are forgotten (worked out again when needed). */
const LOOK_CACHE_FACTOR = 4;

export interface BusRiders extends RiderDrawing {
  /** Draws the first `count` places this frame (0 hides them all). */
  update(places: readonly RiderPlace[], count: number): void;
  dispose(): void;
}

interface Shown {
  passengerId: string;
  busId: string;
}

export function createBusRiders(
  scene: Scene,
  cfg: Pick<PassengersConfig, 'people' | 'riders'>,
): BusRiders {
  const standing = createPeopleMesh(scene, cfg.people, 'standing', 'Riders', FIRST_CAPACITY);
  const seated = createPeopleMesh(scene, cfg.people, 'seated', 'SeatedRiders', FIRST_CAPACITY);
  const groups = [
    { people: standing, shown: [] as Shown[], count: 0 },
    { people: seated, shown: [] as Shown[], count: 0 },
  ];
  const looks = new Map<string, PersonLook>();
  const lookOf = (passengerId: string): PersonLook => {
    let look = looks.get(passengerId);
    if (!look) looks.set(passengerId, (look = personLook(passengerId, cfg.people)));
    return look;
  };

  // Outline: the rider's body, a little bigger, only its inside faces drawn
  const outlineMaterial = new MeshBasicMaterial({ side: BackSide });
  const outline = new Mesh(standing.mesh.geometry, outlineMaterial);
  outline.name = 'RiderOutline';
  outline.matrixAutoUpdate = false;
  outline.visible = false;
  scene.add(outline);
  const body = cfg.people.body;
  const grow = new Matrix4();
  const growBy = (people: PeopleMesh, t: number) =>
    grow.makeScale(
      1 + (2 * t) / body.shoulderWidth,
      1 + t / people.headTop,
      1 + (2 * t) / body.torsoDepth,
    );

  // Unpaid markers: a small diamond over each unpaid rider of the marked bus
  const marker = cfg.riders.unpaidMarker;
  const markerGeometry = new OctahedronGeometry(marker.sizeMeters / 2);
  const markerMaterial = new MeshBasicMaterial({ color: marker.color });
  let markers = new InstancedMesh(markerGeometry, markerMaterial, FIRST_CAPACITY);
  markers.name = 'UnpaidMarkers';
  markers.frustumCulled = false;
  markers.count = 0;
  scene.add(markers);
  let markedBus: string | undefined;

  const position = new Vector3();
  const rotation = new Quaternion();
  const facing = new Quaternion();
  const matrix = new Matrix4();
  const hits: { instanceId?: number | undefined; distance: number }[] = [];
  // three.js works out an instanced mesh's pick bounds once; the riders move with their bus,
  // so they are worked out again (only when picking) after each update
  let boundsStale = true;

  return {
    update(places, count) {
      for (const group of groups) group.count = 0;
      standing.reserve(count);
      seated.reserve(count);
      if (count > markers.instanceMatrix.count) {
        scene.remove(markers);
        markers.dispose();
        markers = new InstancedMesh(markerGeometry, markerMaterial, count * 2);
        markers.name = 'UnpaidMarkers';
        markers.frustumCulled = false;
        scene.add(markers);
      }
      if (looks.size > Math.max(FIRST_CAPACITY, count) * LOOK_CACHE_FACTOR) looks.clear();
      let marked = 0;
      for (let i = 0; i < count; i++) {
        const place = places[i]!;
        const group = groups[place.seated ? 1 : 0]!;
        const look = lookOf(place.passengerId);
        busPointToWorld(place.bus, place.x, place.y, place.z, rotation, position);
        busRotation(place.bus, rotation).multiply(facing.setFromAxisAngle(UP, place.yaw));
        group.people.set(group.count, position, rotation, look);
        const who = (group.shown[group.count] ??= { passengerId: '', busId: '' });
        who.passengerId = place.passengerId;
        who.busId = place.busId;
        group.count++;
        if (!place.paid && place.busId === markedBus) {
          const above = place.y + group.people.headTop * look.scale + marker.aboveHeadMeters;
          busPointToWorld(place.bus, place.x, above, place.z, rotation, position);
          markers.setMatrixAt(marked++, matrix.makeTranslation(position));
        }
      }
      for (const group of groups) group.people.show(group.count);
      markers.count = marked;
      markers.instanceMatrix.needsUpdate = true;
      boundsStale = true;
      if (count === 0) outline.visible = false;
    },
    pick(ray: Raycaster, busId: string) {
      let best: string | undefined;
      let bestDistance = Infinity;
      for (const group of groups) {
        const mesh = group.people.mesh;
        if (group.count === 0) continue;
        if (boundsStale) mesh.computeBoundingSphere();
        hits.length = 0;
        mesh.raycast(ray, hits as never);
        for (const hit of hits) {
          const who = hit.instanceId === undefined ? undefined : group.shown[hit.instanceId];
          if (who && who.busId === busId && hit.distance < bestDistance) {
            best = who.passengerId;
            bestDistance = hit.distance;
          }
        }
      }
      boundsStale = false;
      return best;
    },
    outline(passengerId, color, thicknessMeters) {
      outline.visible = false;
      if (passengerId === undefined) return;
      for (const group of groups) {
        const index = group.shown.findIndex(
          (who, i) => i < group.count && who.passengerId === passengerId,
        );
        if (index < 0) continue;
        outline.geometry = group.people.mesh.geometry;
        group.people.mesh.getMatrixAt(index, outline.matrix);
        outline.matrix.multiply(growBy(group.people, thicknessMeters));
        outline.matrixWorldNeedsUpdate = true;
        outlineMaterial.color.set(color);
        outline.visible = true;
        return;
      }
    },
    markUnpaid(busId) {
      markedBus = busId;
    },
    dispose() {
      scene.remove(outline, markers);
      standing.dispose();
      seated.dispose();
      outlineMaterial.dispose();
      markers.dispose();
      markerGeometry.dispose();
      markerMaterial.dispose();
    },
  };
}
