// Molecule: the player's driving input, merged from the keyboard and from touch buttons
// (the UI module sends those as `driveControl` events).
import type { DriveAction } from '@taxibe/shared';

export interface DriveInput {
  /** True while the action is held, by any source. */
  held(action: DriveAction): boolean;
  /** 1 (left) to -1 (right). */
  steer(): number;
  /** True once after the action was pressed, then false until it is pressed again. */
  consumePress(action: DriveAction): boolean;
  /** A source pressed or released an action. */
  set(source: string, action: DriveAction, pressed: boolean): void;
  /** Releases everything (e.g. when the window loses focus). */
  clear(): void;
}

export function createDriveInput(): DriveInput {
  const holders = new Map<DriveAction, Set<string>>();
  const presses = new Set<DriveAction>();
  const held = (action: DriveAction): boolean => (holders.get(action)?.size ?? 0) > 0;
  return {
    held,
    steer: () => Number(held('left')) - Number(held('right')),
    consumePress(action) {
      return presses.delete(action);
    },
    set(source, action, pressed) {
      let set = holders.get(action);
      if (!set) holders.set(action, (set = new Set()));
      if (pressed) {
        if (set.size === 0) presses.add(action);
        set.add(source);
      } else {
        set.delete(source);
      }
    },
    clear() {
      holders.clear();
      presses.clear();
    },
  };
}
