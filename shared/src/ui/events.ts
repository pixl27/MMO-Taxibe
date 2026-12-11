// Events the HUD shows that any module can set: the current objective (minimap marker).
import { defineEvent } from '../core/events.ts';
import type { GroundPoint } from '../city/route-loop.ts';

/** Where the player should go now, or null when there is no objective (free roam). */
export const objectiveChanged = defineEvent<{ readonly position: GroundPoint } | null>(
  'ui.objectiveChanged',
);
