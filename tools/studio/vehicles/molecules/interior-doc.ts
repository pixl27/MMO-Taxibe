// Molecule: the interior being edited. Holds the data, what is selected and the undo history, and
// offers the editing operations (add, move, turn, delete, reorder). Pure state, no DOM or Three.js,
// so it is tested on its own; the viewport and the panel only call it and listen to it.
import { insidePolygon, type FloorPoint, type VehicleInterior } from '@taxibe/shared';
import { directionYaw, nearestEdge, normalize, roundTo, yawDirection } from '../atoms/geometry.ts';

type Spot = VehicleInterior['spots'][number];
type Door = VehicleInterior['doors'][number];

/** What is selected: a floor polygon (and maybe one of its points), a door, a spot, or a marker. */
export type Selection =
  | { readonly kind: 'floor'; readonly index: number; readonly vertex?: number }
  | { readonly kind: 'door'; readonly index: number }
  | { readonly kind: 'spot'; readonly index: number }
  | { readonly kind: 'receveurStart' }
  | { readonly kind: 'driverSeat' };

export interface InteriorDoc {
  readonly interior: VehicleInterior;
  readonly selection: Selection | undefined;
  /** True when the data changed since it was loaded or saved. */
  readonly dirty: boolean;
  select(selection: Selection | undefined): void;
  /** Applies a change as one undo step. */
  edit(change: (draft: VehicleInterior) => void): void;
  /** Starts a drag: one undo step for the whole drag, then `drag()` for each move. */
  beginDrag(): void;
  drag(change: (draft: VehicleInterior) => void): void;
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  /** Replaces the data (loading a file); clears the history. */
  load(interior: VehicleInterior): void;
  markSaved(): void;
  /** The data rounded for saving. */
  rounded(decimals: number): VehicleInterior;
  onChange(listener: () => void): () => void;
}

export function createInteriorDoc(initial: VehicleInterior): InteriorDoc {
  let interior = structuredClone(initial);
  let selection: Selection | undefined;
  let saved = JSON.stringify(interior);
  const past: VehicleInterior[] = [];
  const future: VehicleInterior[] = [];
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  const keepSelectionValid = () => {
    if (!selection) return;
    const valid =
      (selection.kind === 'floor' && selection.index < interior.walkable.length) ||
      (selection.kind === 'door' && selection.index < interior.doors.length) ||
      (selection.kind === 'spot' && selection.index < interior.spots.length) ||
      selection.kind === 'receveurStart' ||
      selection.kind === 'driverSeat';
    if (!valid) selection = undefined;
    else if (selection.kind === 'floor' && selection.vertex !== undefined) {
      if (selection.vertex >= interior.walkable[selection.index]!.length)
        selection = { kind: 'floor', index: selection.index };
    }
  };

  const remember = () => {
    past.push(structuredClone(interior));
    future.length = 0;
  };

  return {
    get interior() {
      return interior;
    },
    get selection() {
      return selection;
    },
    get dirty() {
      return JSON.stringify(interior) !== saved;
    },
    select(next) {
      selection = next;
      notify();
    },
    edit(change) {
      remember();
      change(interior);
      keepSelectionValid();
      notify();
    },
    beginDrag() {
      remember();
    },
    drag(change) {
      change(interior);
      notify();
    },
    undo() {
      const previous = past.pop();
      if (!previous) return;
      future.push(interior);
      interior = previous;
      keepSelectionValid();
      notify();
    },
    redo() {
      const next = future.pop();
      if (!next) return;
      past.push(interior);
      interior = next;
      keepSelectionValid();
      notify();
    },
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    load(next) {
      interior = structuredClone(next);
      saved = JSON.stringify(interior);
      past.length = 0;
      future.length = 0;
      selection = undefined;
      notify();
    },
    markSaved() {
      saved = JSON.stringify(interior);
      notify();
    },
    rounded(decimals) {
      return roundInterior(interior, decimals);
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** A copy with every number rounded, so saved files stay readable. */
export function roundInterior(interior: VehicleInterior, decimals: number): VehicleInterior {
  const r = (value: number) => roundTo(value, decimals);
  const r2 = (p: readonly [number, number]): [number, number] => [r(p[0]), r(p[1])];
  const r3 = (p: readonly [number, number, number]): [number, number, number] => [
    r(p[0]),
    r(p[1]),
    r(p[2]),
  ];
  return {
    vehicleId: interior.vehicleId,
    floorY: r(interior.floorY),
    walkable: interior.walkable.map((polygon) => polygon.map(r2)),
    doors: interior.doors.map((door) => ({
      id: door.id,
      position: r2(door.position),
      outward: r2(normalize(door.outward)),
    })),
    receveurStart: {
      position: r2(interior.receveurStart.position),
      yaw: r(interior.receveurStart.yaw),
    },
    driverSeat: { position: r3(interior.driverSeat.position), yaw: r(interior.driverSeat.yaw) },
    spots: interior.spots.map((spot) => ({
      kind: spot.kind,
      position: r3(spot.position),
      yaw: r(spot.yaw),
    })),
  };
}

/** A new interior for a vehicle that has none yet: one floor square, a door, the markers. */
export function blankInterior(
  vehicleId: string,
  floorY: number,
  floor: readonly FloorPoint[],
): VehicleInterior {
  const polygon = floor.map(([x, z]) => [x, z] as [number, number]);
  // The door goes on the right side (-X), the curb side in Madagascar
  const right = Math.min(...polygon.map(([x]) => x)) - 1;
  const middle = polygon.reduce((sum, [, z]) => sum + z, 0) / polygon.length;
  const door = nearestEdge([polygon], right, middle)!;
  return {
    vehicleId,
    floorY,
    walkable: [polygon],
    doors: [
      {
        id: 'door',
        position: [door.point[0], door.point[1]],
        outward: outwardOf(door.along, [polygon], door.point),
      },
    ],
    receveurStart: { position: [0, 0], yaw: 0 },
    driverSeat: { position: [0.45, floorY, 1.5], yaw: 0 },
    spots: [],
  };
}

/** The normal of a floor edge that points out of the floor. */
export function outwardOf(
  along: FloorPoint,
  polygons: readonly (readonly FloorPoint[])[],
  at: FloorPoint,
): [number, number] {
  const normal: [number, number] = [along[1], -along[0]];
  const probe = 0.05;
  const inside = polygons.some((polygon) =>
    insidePolygon(polygon, at[0] + normal[0] * probe, at[1] + normal[1] * probe),
  );
  return inside ? [-normal[0], -normal[1]] : normal;
}

// --- Operations: change a draft (call through doc.edit or doc.drag) ---------------------------

export const ops = {
  addFloor(draft: VehicleInterior, points: readonly FloorPoint[]): number {
    draft.walkable.push(points.map(([x, z]) => [x, z]));
    return draft.walkable.length - 1;
  },
  /** Adds a point in the middle of the edge after `vertex`. Returns the new point's index. */
  insertVertex(draft: VehicleInterior, floor: number, vertex: number): number {
    const polygon = draft.walkable[floor]!;
    const a = polygon[vertex]!;
    const b = polygon[(vertex + 1) % polygon.length]!;
    polygon.splice(vertex + 1, 0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    return vertex + 1;
  },
  moveVertex(draft: VehicleInterior, floor: number, vertex: number, to: FloorPoint): void {
    draft.walkable[floor]![vertex] = [to[0], to[1]];
  },
  /** Moves a whole floor polygon by an offset. */
  moveFloor(draft: VehicleInterior, floor: number, by: FloorPoint): void {
    draft.walkable[floor] = draft.walkable[floor]!.map(([x, z]) => [x + by[0], z + by[1]]);
  },
  /** Adds a door on the floor edge nearest to a point, facing out. Returns its index. */
  addDoor(draft: VehicleInterior, at: FloorPoint): number {
    const edge = nearestEdge(draft.walkable, at[0], at[1]);
    const position: [number, number] = edge ? [edge.point[0], edge.point[1]] : [at[0], at[1]];
    const outward: [number, number] = edge
      ? outwardOf(edge.along, draft.walkable, edge.point)
      : [-1, 0];
    let n = draft.doors.length + 1;
    while (draft.doors.some((door) => door.id === `door-${n}`)) n++;
    draft.doors.push({ id: `door-${n}`, position, outward: [outward[0], outward[1]] });
    return draft.doors.length - 1;
  },
  setDoor(draft: VehicleInterior, index: number, change: Partial<Door>): void {
    Object.assign(draft.doors[index]!, change);
  },
  addSpot(draft: VehicleInterior, kind: Spot['kind'], position: Spot['position'], yaw: number) {
    draft.spots.push({ kind, position: [position[0], position[1], position[2]], yaw });
    return draft.spots.length - 1;
  },
  setSpot(draft: VehicleInterior, index: number, change: Partial<Spot>): void {
    Object.assign(draft.spots[index]!, change);
  },
  /**
   * Moves a spot one step earlier (-1) or later (+1) in the fill order, among spots of its kind
   * (seats always fill before standing places). Returns its new index.
   */
  reorderSpot(draft: VehicleInterior, index: number, step: -1 | 1): number {
    const kind = draft.spots[index]!.kind;
    let other = index + step;
    while (other >= 0 && other < draft.spots.length && draft.spots[other]!.kind !== kind)
      other += step;
    if (other < 0 || other >= draft.spots.length) return index;
    const spots = draft.spots;
    [spots[index], spots[other]] = [spots[other]!, spots[index]!];
    return other;
  },
  /** Turns whatever has a facing by an angle (radians). Doors turn their outward direction. */
  turn(draft: VehicleInterior, selection: Selection, by: number): void {
    if (selection.kind === 'spot') draft.spots[selection.index]!.yaw += by;
    else if (selection.kind === 'receveurStart') draft.receveurStart.yaw += by;
    else if (selection.kind === 'driverSeat') draft.driverSeat.yaw += by;
    else if (selection.kind === 'door') {
      const door = draft.doors[selection.index]!;
      const [x, z] = yawDirection(directionYaw(door.outward) + by);
      door.outward = [x, z];
    }
  },
  /** Moves the selected thing so its floor-plan position is `to`. */
  moveTo(draft: VehicleInterior, selection: Selection, to: FloorPoint): void {
    switch (selection.kind) {
      case 'floor':
        if (selection.vertex !== undefined)
          ops.moveVertex(draft, selection.index, selection.vertex, to);
        break;
      case 'door':
        draft.doors[selection.index]!.position = [to[0], to[1]];
        break;
      case 'spot': {
        const spot = draft.spots[selection.index]!;
        spot.position = [to[0], spot.position[1], to[1]];
        break;
      }
      case 'receveurStart':
        draft.receveurStart.position = [to[0], to[1]];
        break;
      case 'driverSeat': {
        const seat = draft.driverSeat;
        seat.position = [to[0], seat.position[1], to[1]];
        break;
      }
    }
  },
  /** Deletes what is selected (a floor point, a floor, a door or a spot). False if it can't be. */
  remove(draft: VehicleInterior, selection: Selection): boolean {
    switch (selection.kind) {
      case 'floor': {
        const polygon = draft.walkable[selection.index]!;
        if (selection.vertex !== undefined) {
          if (polygon.length <= 3) return false;
          polygon.splice(selection.vertex, 1);
        } else draft.walkable.splice(selection.index, 1);
        return true;
      }
      case 'door':
        draft.doors.splice(selection.index, 1);
        return true;
      case 'spot':
        draft.spots.splice(selection.index, 1);
        return true;
      default:
        return false;
    }
  },
  /** A copy of a spot next to it (handy for rows of seats). Returns the copy's index. */
  duplicateSpot(draft: VehicleInterior, index: number, offset: FloorPoint): number {
    const spot = draft.spots[index]!;
    draft.spots.splice(index + 1, 0, {
      kind: spot.kind,
      position: [spot.position[0] + offset[0], spot.position[1], spot.position[2] + offset[1]],
      yaw: spot.yaw,
    });
    return index + 1;
  },
};

/** Where the selected thing sits on the floor plan (for dragging it). */
export function positionOf(
  interior: VehicleInterior,
  selection: Selection,
): FloorPoint | undefined {
  switch (selection.kind) {
    case 'floor':
      return selection.vertex === undefined
        ? undefined
        : interior.walkable[selection.index]?.[selection.vertex];
    case 'door':
      return interior.doors[selection.index]?.position;
    case 'spot': {
      const p = interior.spots[selection.index]?.position;
      return p && [p[0], p[2]];
    }
    case 'receveurStart':
      return interior.receveurStart.position;
    case 'driverSeat':
      return [interior.driverSeat.position[0], interior.driverSeat.position[2]];
  }
}

/** Are two selections the same thing? */
export function sameSelection(a: Selection | undefined, b: Selection | undefined): boolean {
  if (!a || !b) return a === b;
  if (a.kind !== b.kind) return false;
  if ('index' in a && 'index' in b && a.index !== b.index) return false;
  if (a.kind === 'floor' && b.kind === 'floor') return a.vertex === b.vertex;
  return true;
}
