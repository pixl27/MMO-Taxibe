// Atom: which card of a carousel is chosen. Pure.

/** Index of the card whose centre is nearest to `viewCentre` (-1 without cards). */
export function nearestCard(centres: readonly number[], viewCentre: number): number {
  let best = -1;
  let distance = Infinity;
  centres.forEach((centre, index) => {
    const d = Math.abs(centre - viewCentre);
    if (d < distance) {
      best = index;
      distance = d;
    }
  });
  return best;
}

/** `index` moved by `step`, stopping at both ends. */
export function stepCard(index: number, step: number, count: number): number {
  return Math.min(Math.max(index + step, 0), Math.max(count - 1, 0));
}

/** `index` moved by `step`, going round at the ends (the section bar). */
export function stepAround(index: number, step: number, count: number): number {
  return (index + step + count) % count;
}
