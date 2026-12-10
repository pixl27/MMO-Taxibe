// Anti-roll bar (Vehicle Fundamentals, "Anti-roll bar"): moves load from the less compressed to the
// more compressed wheel of one axle, so the body rolls less in turns. The axle's total load is
// unchanged, so it changes balance, not grip.

export interface WheelSuspension {
  readonly grounded: boolean;
  /** How far the spring is pushed in from rest. Unit: meters. */
  readonly compression: number;
  /** Force the spring already pushes with. Unit: newtons. */
  readonly force: number;
}

/**
 * Extra suspension force for the left and right wheel of one axle. Wheels in the air get nothing
 * and count as uncompressed; no wheel's total suspension force may pull. Unit: newtons.
 */
export function antiRollForces(
  left: WheelSuspension,
  right: WheelSuspension,
  stiffness: number,
): [number, number] {
  const x = (w: WheelSuspension): number => (w.grounded ? w.compression : 0);
  const bar = (x(left) - x(right)) * stiffness;
  const extra = (w: WheelSuspension, f: number): number => (w.grounded ? Math.max(f, -w.force) : 0);
  return [extra(left, bar), extra(right, -bar)];
}
