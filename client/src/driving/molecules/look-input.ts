// Molecule: looking around. PC: click to capture the mouse (Esc frees it), move to look, wheel to
// zoom, middle click to recentre. Phone: drag a finger on the game view (not on a button).
import type { DrivingConfig } from '@taxibe/shared';

export interface LookHandlers {
  /** Look offset change. Unit: radians. */
  look(dYaw: number, dPitch: number): void;
  /** +1 = zoom out, -1 = zoom in. */
  zoom(direction: number): void;
  recenter(): void;
}

const MIDDLE_BUTTON = 1;

export function attachLook(
  canvas: HTMLCanvasElement,
  cfg: DrivingConfig['camera'],
  on: LookHandlers,
): () => void {
  const touches = new Map<number, { x: number; y: number }>();
  const onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    } else if (e.button === MIDDLE_BUTTON) {
      on.recenter();
    } else if (document.pointerLockElement !== canvas) {
      void canvas.requestPointerLock?.();
    }
  };
  const onPointerMove = (e: PointerEvent): void => {
    const last = touches.get(e.pointerId);
    if (last) {
      on.look(
        (e.clientX - last.x) * cfg.touchSensitivity,
        (e.clientY - last.y) * cfg.touchSensitivity,
      );
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    } else if (document.pointerLockElement === canvas) {
      on.look(e.movementX * cfg.mouseSensitivity, e.movementY * cfg.mouseSensitivity);
    }
  };
  const onPointerUp = (e: PointerEvent): void => {
    touches.delete(e.pointerId);
  };
  const onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    on.zoom(Math.sign(e.deltaY));
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  return () => {
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerUp);
    canvas.removeEventListener('wheel', onWheel);
  };
}
