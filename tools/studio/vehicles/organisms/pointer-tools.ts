// Organism: what the mouse does in the 3D view, by tool. Select picks and drags markers (floor
// points, whole floors, doors, spots, the receveur's start, the driver's seat); Floor draws a new
// walkable polygon point by point; the other tools place a door, seat, standing place, or move the
// receveur's start or the driver's seat. Orbit (right drag / wheel) stays with OrbitControls.
import type { FloorPoint, VehicleInterior } from '@taxibe/shared';
import { snap } from '../atoms/geometry.ts';
import type { EditorSettings } from '../atoms/settings.ts';
import { ops, positionOf, type InteriorDoc, type Selection } from '../molecules/interior-doc.ts';
import type { Viewport } from './viewport.ts';

export const TOOLS = [
  'select',
  'floor',
  'door',
  'seat',
  'stand',
  'receveurStart',
  'driverSeat',
] as const;
export type Tool = (typeof TOOLS)[number];

export interface PointerTools {
  readonly tool: Tool;
  setTool(tool: Tool): void;
  setSnap(step: number): void;
  /** The floor being drawn, for drawing it. */
  readonly draft: { points: FloorPoint[]; pointer?: FloorPoint } | undefined;
  /** Finishes the floor being drawn (Enter). */
  closeFloor(): void;
  cancel(): void;
  onToolChange(listener: (tool: Tool) => void): void;
  dispose(): void;
}

/** Height of the plane a selection moves on (its own height, so seats stay at seat level). */
function heightOf(interior: VehicleInterior, selection: Selection): number {
  if (selection.kind === 'spot') return interior.spots[selection.index]!.position[1];
  if (selection.kind === 'driverSeat') return interior.driverSeat.position[1];
  return interior.floorY;
}

export function createPointerTools(
  viewport: Viewport,
  doc: InteriorDoc,
  settings: EditorSettings,
  redraw: () => void,
): PointerTools {
  let tool: Tool = 'select';
  let step = settings.defaultSnap;
  let draft: { points: FloorPoint[]; pointer?: FloorPoint } | undefined;
  let drag: { selection: Selection; y: number; from: FloorPoint; moved: boolean } | undefined;
  const lastYaw = { seat: 0, stand: Math.PI / 2 };
  const toolListeners = new Set<(tool: Tool) => void>();
  const element = viewport.element;

  const snapped = (point: FloorPoint): FloorPoint => [snap(point[0], step), snap(point[1], step)];

  const setTool = (next: Tool) => {
    tool = next;
    draft = next === 'floor' ? { points: [] } : undefined;
    element.style.cursor = next === 'select' ? 'default' : 'crosshair';
    toolListeners.forEach((listener) => listener(next));
    redraw();
  };

  const closeFloor = () => {
    if (!draft || draft.points.length < 3) return;
    const points = draft.points;
    let index = 0;
    doc.edit((d) => (index = ops.addFloor(d, points)));
    doc.select({ kind: 'floor', index });
    draft = { points: [] };
    redraw();
  };

  const place = (event: PointerEvent) => {
    const interior = doc.interior;
    const y = interior.floorY;
    switch (tool) {
      case 'floor': {
        const point = viewport.pointAt(event, y);
        if (!point || !draft) return;
        const p = snapped(point);
        const first = draft.points[0];
        if (
          first &&
          draft.points.length >= 3 &&
          Math.hypot(first[0] - p[0], first[1] - p[1]) < settings.markers.vertexRadius * 3
        )
          closeFloor();
        else {
          draft.points.push(p);
          redraw();
        }
        return;
      }
      case 'door': {
        const point = viewport.pointAt(event, y);
        if (!point) return;
        let index = 0;
        doc.edit((d) => (index = ops.addDoor(d, snapped(point))));
        doc.select({ kind: 'door', index });
        return;
      }
      case 'seat':
      case 'stand': {
        const height = tool === 'seat' ? y + settings.seatHeightAboveFloor : y;
        const point = viewport.pointAt(event, height);
        if (!point) return;
        const [x, z] = snapped(point);
        const kind = tool;
        let index = 0;
        doc.edit((d) => (index = ops.addSpot(d, kind, [x, height, z], lastYaw[kind])));
        doc.select({ kind: 'spot', index });
        return;
      }
      case 'receveurStart':
      case 'driverSeat': {
        const selection: Selection = { kind: tool };
        const point = viewport.pointAt(event, heightOf(interior, selection));
        if (!point) return;
        doc.edit((d) => ops.moveTo(d, selection, snapped(point)));
        doc.select(selection);
        return;
      }
    }
  };

  const onDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    if (tool !== 'select') {
      viewport.controls.enabled = false;
      place(event);
      return;
    }
    const selection = viewport.pick(event);
    doc.select(selection);
    if (!selection) return;
    const y = heightOf(doc.interior, selection);
    const from = viewport.pointAt(event, y);
    const movable = positionOf(doc.interior, selection) !== undefined || selection.kind === 'floor';
    if (!from || !movable) return;
    viewport.controls.enabled = false;
    drag = { selection, y, from, moved: false };
    element.setPointerCapture(event.pointerId);
  };

  const onMove = (event: PointerEvent) => {
    if (draft) {
      const point = viewport.pointAt(event, doc.interior.floorY);
      if (point) draft.pointer = snapped(point);
      else delete draft.pointer;
      redraw();
      return;
    }
    if (!drag) return;
    const point = viewport.pointAt(event, drag.y);
    if (!point) return;
    if (!drag.moved) {
      doc.beginDrag();
      drag.moved = true;
    }
    const { selection } = drag;
    if (selection.kind === 'floor' && selection.vertex === undefined) {
      // A whole floor moves by whole snap steps from where the drag started
      const by = snapped([point[0] - drag.from[0], point[1] - drag.from[1]]);
      if (by[0] === 0 && by[1] === 0) return;
      doc.drag((d) => ops.moveFloor(d, selection.index, by));
      drag.from = [drag.from[0] + by[0], drag.from[1] + by[1]];
    } else doc.drag((d) => ops.moveTo(d, selection, snapped(point)));
  };

  const onUp = (event: PointerEvent) => {
    if (event.button !== 0) return;
    viewport.controls.enabled = true;
    if (drag && element.hasPointerCapture(event.pointerId))
      element.releasePointerCapture(event.pointerId);
    drag = undefined;
  };

  // Capture phase: runs before OrbitControls' own listener on the same canvas
  element.addEventListener('pointerdown', onDown, { capture: true });
  element.addEventListener('pointermove', onMove);
  element.addEventListener('pointerup', onUp);

  // New spots keep the facing of the last one turned, so rows are quick to place
  doc.onChange(() => {
    const s = doc.selection;
    if (s?.kind === 'spot') {
      const spot = doc.interior.spots[s.index];
      if (spot) lastYaw[spot.kind] = spot.yaw;
    }
  });

  return {
    get tool() {
      return tool;
    },
    get draft() {
      return draft;
    },
    setTool,
    setSnap(next) {
      step = next;
    },
    closeFloor,
    cancel() {
      if (draft && draft.points.length > 0) {
        draft = { points: [] };
        redraw();
      } else setTool('select');
    },
    onToolChange(listener) {
      toolListeners.add(listener);
    },
    dispose() {
      element.removeEventListener('pointerdown', onDown, { capture: true });
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerup', onUp);
    },
  };
}
