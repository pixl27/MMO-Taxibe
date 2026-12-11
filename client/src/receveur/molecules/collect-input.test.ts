import { describe, expect, it } from 'vitest';
import { attachCollectPointer } from './collect-input.ts';

const tap = { maxMovePixels: 12, maxSeconds: 0.35 };

/** A stand-in canvas: 200 × 100 pixels at the page's top left. */
function fakeCanvas(): HTMLCanvasElement {
  const target = new EventTarget() as EventTarget & { getBoundingClientRect(): DOMRect };
  target.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect;
  return target as unknown as HTMLCanvasElement;
}

function pointer(
  canvas: HTMLCanvasElement,
  type: string,
  fields: { pointerType?: string; button?: number; clientX?: number; clientY?: number },
): void {
  const event = new Event(type);
  for (const [key, value] of Object.entries({
    pointerType: 'mouse',
    button: 0,
    pointerId: 1,
    clientX: 0,
    clientY: 0,
    ...fields,
  }))
    Object.defineProperty(event, key, { value });
  canvas.dispatchEvent(event);
}

describe('collect pointer', () => {
  it('aims at the centre of the view while the mouse is captured', () => {
    const canvas = fakeCanvas();
    const collected: number[][] = [];
    const input = attachCollectPointer(
      canvas,
      tap,
      (x, y) => collected.push([x, y]),
      () => true,
    );
    expect(input.aim()).toEqual({ x: 0, y: 0 });
    pointer(canvas, 'pointerdown', { clientX: 10, clientY: 10 });
    expect(collected).toEqual([[0, 0]]);
  });

  it('keeps aiming and collecting with the cursor once the capture is lost', () => {
    // Regression: after switching windows the capture was gone and aiming stopped for good
    const canvas = fakeCanvas();
    let captured = true;
    const collected: number[][] = [];
    const input = attachCollectPointer(
      canvas,
      tap,
      (x, y) => collected.push([x, y]),
      () => captured,
    );
    captured = false;
    expect(input.aim()).toBeUndefined();
    pointer(canvas, 'pointermove', { clientX: 150, clientY: 25 });
    expect(input.aim()).toEqual({ x: 0.5, y: 0.5, over: true });
    pointer(canvas, 'pointerdown', { clientX: 50, clientY: 75 });
    expect(collected).toEqual([[-0.5, -0.5]]);
    pointer(canvas, 'pointerleave', {});
    expect(input.aim()).toBeUndefined();
  });

  it('collects on a short touch tap, not on a drag', () => {
    const canvas = fakeCanvas();
    const collected: number[][] = [];
    attachCollectPointer(
      canvas,
      tap,
      (x, y) => collected.push([x, y]),
      () => false,
    );
    pointer(canvas, 'pointerdown', { pointerType: 'touch', clientX: 50, clientY: 25 });
    pointer(canvas, 'pointerup', { pointerType: 'touch', clientX: 50, clientY: 25 });
    pointer(canvas, 'pointerdown', { pointerType: 'touch', clientX: 100, clientY: 50 });
    pointer(canvas, 'pointerup', { pointerType: 'touch', clientX: 180, clientY: 50 });
    expect(collected).toEqual([[-0.5, 0.5]]);
  });
});
