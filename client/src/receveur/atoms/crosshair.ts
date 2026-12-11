// Atom: a small dot at the centre of the game view, shown while the PC pointer is captured in
// first person, so the receveur sees what a click aims at. A plain element over the canvas (no
// draw call); it never takes pointer events.
import type { ReceveurConfig } from '@taxibe/shared';

export interface Crosshair {
  show(visible: boolean): void;
  dispose(): void;
}

export function createCrosshair(
  canvas: HTMLCanvasElement,
  cfg: ReceveurConfig['crosshair'],
): Crosshair {
  const dot = document.createElement('div');
  dot.className = 'receveur-crosshair';
  const size = `${cfg.sizePixels}px`;
  Object.assign(dot.style, {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: size,
    height: size,
    transform: 'translate(-50%, -50%)',
    borderRadius: '50%',
    background: cfg.color,
    pointerEvents: 'none',
  });
  dot.hidden = true;
  canvas.parentElement?.append(dot);
  return {
    show(visible) {
      if (dot.hidden === visible) dot.hidden = !visible;
    },
    dispose: () => dot.remove(),
  };
}
