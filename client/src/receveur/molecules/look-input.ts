// Molecule: looking around in first person. PC: mouse moves while the pointer is captured (the
// driving view captures it on click; Esc frees it). Phone: drag a finger on the game view.
// Sensitivities are the driving camera's (driving.json camera), so both roles feel the same.
import type { DrivingConfig } from '@taxibe/shared';

/** dYaw positive turns left, dPitch positive looks up. Unit: radians. */
export type LookHandler = (dYaw: number, dPitch: number) => void;

export function attachFirstPersonLook(
  canvas: HTMLCanvasElement,
  cfg: Pick<DrivingConfig['camera'], 'mouseSensitivity' | 'touchSensitivity'>,
  look: LookHandler,
): () => void {
  const touches = new Map<number, { x: number; y: number }>();
  const onDown = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onMove = (e: PointerEvent): void => {
    const last = touches.get(e.pointerId);
    if (last) {
      look(
        -(e.clientX - last.x) * cfg.touchSensitivity,
        -(e.clientY - last.y) * cfg.touchSensitivity,
      );
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    } else if (document.pointerLockElement === canvas) {
      look(-e.movementX * cfg.mouseSensitivity, -e.movementY * cfg.mouseSensitivity);
    }
  };
  const onUp = (e: PointerEvent): void => void touches.delete(e.pointerId);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  return () => {
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
  };
}
