// Molecule: how the receveur points at a rider to collect. PC: while the pointer is captured
// (first person look), the centre of the view; otherwise the mouse cursor over the view, so
// aiming keeps working when the capture is lost (switching windows, Esc). A left click collects
// at that point. Phone: a short tap that barely moves collects at the tapped point (a longer drag
// looks around instead).
// Points are in normalized device coordinates (-1 to 1, +y up), as three.js rays use.
import type { ReceveurConfig } from '@taxibe/shared';

export interface AimPoint {
  readonly x: number;
  readonly y: number;
}

export interface CollectPointer {
  /** Where the PC mouse aims this frame (centre while captured, else the cursor), or none. */
  aim(): AimPoint | undefined;
  /** True while the PC pointer is captured (the centre of the view is the aim). */
  captured(): boolean;
  dispose(): void;
}

const LEFT_BUTTON = 0;
const MS_PER_SECOND = 1000;
const CENTRE: AimPoint = { x: 0, y: 0 };

export function attachCollectPointer(
  canvas: HTMLCanvasElement,
  tap: ReceveurConfig['tap'],
  collectAt: (ndcX: number, ndcY: number) => void,
  isCaptured: () => boolean = () => document.pointerLockElement === canvas,
): CollectPointer {
  const touches = new Map<number, { x: number; y: number; at: number }>();
  // The mouse cursor over the view, in device coordinates (none while it is outside)
  const cursor = { x: 0, y: 0, over: false };
  const toDevice = (clientX: number, clientY: number, out: { x: number; y: number }): void => {
    const box = canvas.getBoundingClientRect();
    out.x = ((clientX - box.left) / box.width) * 2 - 1;
    out.y = -(((clientY - box.top) / box.height) * 2 - 1);
  };
  const tapPoint = { x: 0, y: 0 };

  const onDown = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY, at: e.timeStamp });
      return;
    }
    if (e.button !== LEFT_BUTTON) return;
    if (isCaptured()) {
      collectAt(CENTRE.x, CENTRE.y);
    } else {
      toDevice(e.clientX, e.clientY, cursor);
      cursor.over = true;
      collectAt(cursor.x, cursor.y);
    }
  };
  const onMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch' || isCaptured()) return;
    toDevice(e.clientX, e.clientY, cursor);
    cursor.over = true;
  };
  const onLeave = (e: PointerEvent): void => {
    if (e.pointerType !== 'touch') cursor.over = false;
  };
  const onUp = (e: PointerEvent): void => {
    const start = touches.get(e.pointerId);
    touches.delete(e.pointerId);
    if (!start) return;
    const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (moved > tap.maxMovePixels || e.timeStamp - start.at > tap.maxSeconds * MS_PER_SECOND)
      return;
    toDevice(e.clientX, e.clientY, tapPoint);
    collectAt(tapPoint.x, tapPoint.y);
  };
  const onCancel = (e: PointerEvent): void => void touches.delete(e.pointerId);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  return {
    aim: () => (isCaptured() ? CENTRE : cursor.over ? cursor : undefined),
    captured: isCaptured,
    dispose() {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
    },
  };
}
