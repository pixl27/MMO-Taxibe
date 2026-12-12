// Molecule: the vehicle's numbers as bars (longer is better), with what the chosen part would
// change: a green end for a gain, an orange one for a loss, and the numbers before → after.
import type { Translator, VehicleStats } from '@taxibe/shared';
import { el } from '../atoms/element.ts';

const STATS: readonly {
  readonly key: keyof VehicleStats;
  readonly digits: number;
  readonly higherIsBetter: boolean;
}[] = [
  { key: 'topSpeedKmh', digits: 0, higherIsBetter: true },
  { key: 'secondsTo100', digits: 2, higherIsBetter: false },
  { key: 'brakingMeters', digits: 1, higherIsBetter: false },
  { key: 'corneringG', digits: 2, higherIsBetter: true },
  { key: 'massKg', digits: 0, higherIsBetter: false },
];

export interface StatBars {
  readonly element: HTMLElement;
  /** `all`: every state a part can lead to, so bars of one stat share a scale. */
  update(now: VehicleStats, after: VehicleStats | undefined, all: readonly VehicleStats[]): void;
}

export function createStatBars(i18n: Translator): StatBars {
  const element = el('div', 'garage-stats');
  const rows = STATS.map((stat) => {
    const value = el('span', 'garage-stats__value');
    const head = el('div', 'garage-stats__head');
    head.append(el('span', '', i18n.t(`ui.garage.stats.${stat.key}`)), value);
    const bar = el('div', 'garage-stats__bar');
    const change = el('div', 'garage-stats__change');
    const fill = el('div', 'garage-stats__fill');
    bar.append(change, fill);
    element.append(head, bar);
    return { ...stat, value, change, fill };
  });
  return {
    element,
    update(now, after, all) {
      for (const { key, digits, higherIsBetter, value, change, fill } of rows) {
        const values = all.map((stats) => stats[key]);
        const best = higherIsBetter ? Math.max(...values) : Math.min(...values);
        const share = (v: number): number => (higherIsBetter ? v / best : best / v);
        const before = now[key].toFixed(digits);
        const next = (after ?? now)[key].toFixed(digits);
        const from = share(now[key]);
        const to = share((after ?? now)[key]);
        value.textContent = next === before ? before : `${before} → ${next}`;
        for (const node of [value, change]) {
          node.classList.toggle('is-better', next !== before && to > from);
          node.classList.toggle('is-worse', next !== before && to < from);
        }
        fill.style.width = `${Math.min(from, to) * 100}%`;
        change.style.width = `${Math.max(from, to) * 100}%`;
      }
    },
  };
}
