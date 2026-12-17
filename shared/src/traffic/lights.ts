// The traffic lights (M11): the whole city shares one cycle of four phases, and each crossing
// says which street starts. One small number then tells every light's color, so online the server
// syncs only that (a few changes per minute).
import type { TrafficConfig } from './config.schema.ts';
import type { Axis, Junction } from './signs.ts';

export const LIGHT_COLORS = ['red', 'orange', 'green'] as const;
export type LightColor = (typeof LIGHT_COLORS)[number];

export interface LightState {
  /** 0: first street green, 1: first street orange, 2: second green, 3: second orange. */
  phase: number;
  /** Time in this phase. Unit: seconds. */
  elapsed: number;
}

const PHASES = 4;
const PHASES_PER_STREET = 2;

export function stepLights(
  state: LightState,
  dtSeconds: number,
  cfg: TrafficConfig['lights'],
): void {
  state.elapsed += dtSeconds;
  for (;;) {
    const lasts = state.phase % PHASES_PER_STREET === 0 ? cfg.greenSeconds : cfg.orangeSeconds;
    if (state.elapsed < lasts) return;
    state.elapsed -= lasts;
    state.phase = (state.phase + 1) % PHASES;
  }
}

/** What the light shows to vehicles driving along `axis`. */
export function lightColor(junction: Junction, axis: Axis, phase: number): LightColor {
  if ((axis === junction.axis) !== phase < PHASES_PER_STREET) return 'red';
  return phase % PHASES_PER_STREET === 0 ? 'green' : 'orange';
}

/** The light turned red less than the grace time ago. */
export function justTurnedRed(state: LightState, cfg: TrafficConfig['lights']): boolean {
  return state.phase % PHASES_PER_STREET === 0 && state.elapsed < cfg.redGraceSeconds;
}
