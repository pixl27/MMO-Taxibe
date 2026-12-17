// Atom: the riders drawing other modules can reach (the receveur picks and outlines the riders of
// their bus, and marks the unpaid ones). Set by the passengers module while it runs; until then, nothing is picked.
import type { Raycaster } from 'three';

export interface RiderDrawing {
  /** The passenger of this bus the ray hits first, if any. */
  pick(ray: Raycaster, busId: string): string | undefined;
  /** Outlines this passenger (if drawn) in this color, or nobody (undefined). */
  outline(passengerId: string | undefined, color: string, thicknessMeters: number): void;
  /** Shows a marker over the unpaid riders of this bus (the receveur's), or of none. */
  markUnpaid(busId: string | undefined): void;
}

let current: RiderDrawing | undefined;

export function setDrawnRiders(drawing: RiderDrawing | undefined): void {
  current = drawing;
}

/** The passenger of this bus under the ray, if any (riders are drawn every frame). */
export function pickRider(ray: Raycaster, busId: string): string | undefined {
  return current?.pick(ray, busId);
}

/** Outlines one rider, or nobody. */
export function outlineRider(
  passengerId: string | undefined,
  color: string,
  thicknessMeters: number,
): void {
  current?.outline(passengerId, color, thicknessMeters);
}

/** Marks the unpaid riders of this bus (a marker over their heads), or of none. */
export function markUnpaidRiders(busId: string | undefined): void {
  current?.markUnpaid(busId);
}
