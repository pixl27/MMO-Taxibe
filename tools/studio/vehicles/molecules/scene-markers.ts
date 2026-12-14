// Molecule: draws an interior as Three.js markers: the walkable floor (with its points), doors and
// their outward arrows, seats and standing places numbered in fill order, the receveur's start and
// the driver's seat. Every pickable mesh carries its Selection in userData.selection.
import {
  ArrowHelper,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Line,
  LineBasicMaterial,
  LineLoop,
  Mesh,
  MeshBasicMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Sprite,
  Vector2,
  Vector3,
  type Material,
  type Object3D,
} from 'three';
import { spotFillOrder, type FloorPoint, type VehicleInterior } from '@taxibe/shared';
import { yawDirection } from '../atoms/geometry.ts';
import { labelSprite } from '../atoms/label-sprite.ts';
import type { EditorSettings } from '../atoms/settings.ts';
import { sameSelection, type Selection } from './interior-doc.ts';

/** Lifts lines and handles a little above the floor so they don't flicker into it. */
const LIFT = 0.005;

export interface MarkerInput {
  readonly interior: VehicleInterior;
  readonly selection: Selection | undefined;
  /** Points of a floor being drawn, plus where the mouse is. */
  readonly draft?: { readonly points: readonly FloorPoint[]; readonly pointer?: FloorPoint };
}

export function drawInterior(input: MarkerInput, settings: EditorSettings): Group {
  const { interior, selection } = input;
  const { markers, colors } = settings;
  const group = new Group();
  const y = interior.floorY;
  const isSelected = (target: Selection) => sameSelection(selection, target);
  const colorFor = (target: Selection, base: string) =>
    isSelected(target) ? colors.selected : base;
  const pickable = (object: Object3D, target: Selection) => {
    object.userData['selection'] = target;
    return object;
  };

  // Walkable floor
  interior.walkable.forEach((polygon, index) => {
    if (polygon.length < 3) return;
    const floorSelected = selection?.kind === 'floor' && selection.index === index;
    const shape = new Shape(polygon.map(([x, z]) => new Vector2(x, -z)));
    const geometry = new ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0);
    const mesh = new Mesh(
      geometry,
      new MeshBasicMaterial({
        color: floorSelected ? colors.floorSelected : colors.floor,
        transparent: true,
        opacity: floorSelected ? 0.55 : 0.35,
        side: DoubleSide,
        depthWrite: false,
      }),
    );
    group.add(pickable(mesh, { kind: 'floor', index }));
    const outline = new LineLoop(
      new BufferGeometry().setFromPoints(polygon.map(([x, z]) => new Vector3(x, y + LIFT, z))),
      new LineBasicMaterial({ color: floorSelected ? colors.floorSelected : colors.floor }),
    );
    group.add(outline);
    polygon.forEach(([x, z], vertex) => {
      const target: Selection = { kind: 'floor', index, vertex };
      const handle = new Mesh(
        new SphereGeometry(markers.vertexRadius * (isSelected(target) ? markers.selectedScale : 1)),
        new MeshBasicMaterial({ color: colorFor(target, colors.vertex) }),
      );
      handle.position.set(x, y + LIFT, z);
      group.add(pickable(handle, target));
    });
  });

  // Doors
  interior.doors.forEach((door, index) => {
    const target: Selection = { kind: 'door', index };
    const color = colorFor(target, colors.door);
    const post = new Mesh(
      new CylinderGeometry(markers.vertexRadius * 1.5, markers.vertexRadius * 1.5, 1.8),
      new MeshBasicMaterial({ color }),
    );
    post.position.set(door.position[0], y + 0.9, door.position[1]);
    group.add(pickable(post, target));
    group.add(
      arrow(
        [door.outward[0], door.outward[1]],
        door.position,
        y + LIFT,
        color,
        markers.arrowLength * 1.5,
      ),
    );
    const label = labelSprite(door.id, color, markers.labelSize);
    label.position.set(door.position[0], y + 2, door.position[1]);
    group.add(label);
  });

  // Passenger spots, numbered in fill order
  const order = spotFillOrder(interior);
  order.forEach((index, rank) => {
    const spot = interior.spots[index]!;
    const target: Selection = { kind: 'spot', index };
    const base = spot.kind === 'seat' ? colors.seat : colors.stand;
    const color = colorFor(target, base);
    const scale = isSelected(target) ? markers.selectedScale : 1;
    const height = spot.kind === 'seat' ? markers.seatHeight : markers.standHeight;
    const body = new Mesh(
      new CylinderGeometry(markers.spotRadius * scale, markers.spotRadius * scale, height, 20),
      new MeshBasicMaterial({ color, transparent: spot.kind === 'stand', opacity: 0.6 }),
    );
    const [x, sy, z] = spot.position;
    body.position.set(x, sy + height / 2, z);
    group.add(pickable(body, target));
    group.add(
      arrow(yawDirection(spot.yaw), [x, z], sy + height + LIFT, color, markers.arrowLength),
    );
    const label = labelSprite(String(rank + 1), color, markers.labelSize);
    label.position.set(x, sy + height + markers.labelSize, z);
    group.add(label);
  });

  // Receveur start and driver seat
  const start = interior.receveurStart;
  const startTarget: Selection = { kind: 'receveurStart' };
  group.add(
    person(
      start.position,
      y,
      markers.standHeight,
      colorFor(startTarget, colors.receveurStart),
      markers,
      startTarget,
      pickable,
    ),
  );
  group.add(
    arrow(
      yawDirection(start.yaw),
      start.position,
      y + markers.standHeight + LIFT,
      colorFor(startTarget, colors.receveurStart),
      markers.arrowLength,
    ),
  );
  const seat = interior.driverSeat;
  const seatTarget: Selection = { kind: 'driverSeat' };
  const seatPoint: FloorPoint = [seat.position[0], seat.position[2]];
  group.add(
    person(
      seatPoint,
      seat.position[1],
      markers.seatHeight,
      colorFor(seatTarget, colors.driverSeat),
      markers,
      seatTarget,
      pickable,
    ),
  );
  group.add(
    arrow(
      yawDirection(seat.yaw),
      seatPoint,
      seat.position[1] + markers.seatHeight + LIFT,
      colorFor(seatTarget, colors.driverSeat),
      markers.arrowLength,
    ),
  );

  // Floor being drawn
  if (input.draft && input.draft.points.length > 0) {
    const points = [...input.draft.points, ...(input.draft.pointer ? [input.draft.pointer] : [])];
    group.add(
      new Line(
        new BufferGeometry().setFromPoints(points.map(([x, z]) => new Vector3(x, y + LIFT * 2, z))),
        new LineBasicMaterial({ color: colors.draft }),
      ),
    );
    for (const [x, z] of input.draft.points) {
      const dot = new Mesh(
        new SphereGeometry(markers.vertexRadius),
        new MeshBasicMaterial({ color: colors.draft }),
      );
      dot.position.set(x, y + LIFT, z);
      group.add(dot);
    }
  }
  return group;
}

function arrow(direction: FloorPoint, at: FloorPoint, y: number, color: string, length: number) {
  return new ArrowHelper(
    new Vector3(direction[0], 0, direction[1]).normalize(),
    new Vector3(at[0], y, at[1]),
    length,
    new Color(color),
    length * 0.35,
    length * 0.25,
  );
}

function person(
  at: FloorPoint,
  y: number,
  height: number,
  color: string,
  markers: EditorSettings['markers'],
  target: Selection,
  pickable: (object: Object3D, target: Selection) => Object3D,
): Object3D {
  const mesh = new Mesh(
    new CylinderGeometry(markers.spotRadius * 0.7, markers.spotRadius * 0.7, height, 12),
    new MeshBasicMaterial({ color, transparent: true, opacity: 0.75 }),
  );
  mesh.position.set(at[0], y + height / 2, at[1]);
  return pickable(mesh, target);
}

/** Frees the GPU memory of a group made by drawInterior. */
export function disposeMarkers(group: Group): void {
  group.traverse((object) => {
    if (object instanceof Mesh || object instanceof Line || object instanceof Sprite) {
      object.geometry.dispose();
      const materials = (
        Array.isArray(object.material) ? object.material : [object.material]
      ) as Material[];
      for (const material of materials) {
        (material as MeshBasicMaterial).map?.dispose();
        material.dispose();
      }
    }
  });
}
