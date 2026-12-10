// Atom: which driving action each key triggers (KeyboardEvent.code, so it works on any layout).
import { DRIVE_ACTIONS, type DriveAction, type DrivingConfig } from '@taxibe/shared';

export function keyBindings(keyboard: DrivingConfig['keyboard']): ReadonlyMap<string, DriveAction> {
  const bindings = new Map<string, DriveAction>();
  for (const action of DRIVE_ACTIONS) {
    for (const code of keyboard[action]) bindings.set(code, action);
  }
  return bindings;
}
