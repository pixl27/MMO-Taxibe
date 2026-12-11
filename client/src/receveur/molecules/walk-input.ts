// Molecule: the receveur's controls, with the same keys and touch buttons as driving (config
// driving.json keyboard, driveControl events from the UI): forward / back walk, left / right
// step sideways, the camera key switches between first person and the outside camera.
import { driveControl, type DriveAction, type DrivingConfig, type EventBus } from '@taxibe/shared';
import type { WalkInput } from './walk.ts';

const WALK_ACTIONS: ReadonlySet<DriveAction> = new Set([
  'forward',
  'back',
  'left',
  'right',
  'camera',
] as const);

export interface WalkControls {
  /** The walking input right now. */
  input(): WalkInput;
  /** True once after the camera key or button was pressed. */
  consumeCameraPress(): boolean;
  dispose(): void;
}

export function attachWalkControls(
  events: EventBus,
  keyboard: DrivingConfig['keyboard'],
): WalkControls {
  const bindings = new Map<string, DriveAction>();
  for (const action of WALK_ACTIONS) {
    for (const code of keyboard[action]) bindings.set(code, action);
  }
  const holders = new Map<DriveAction, Set<string>>();
  let cameraPressed = false;
  const set = (source: string, action: DriveAction, pressed: boolean): void => {
    let set = holders.get(action);
    if (!set) holders.set(action, (set = new Set()));
    if (pressed && set.size === 0 && action === 'camera') cameraPressed = true;
    if (pressed) set.add(source);
    else set.delete(source);
  };
  const held = (action: DriveAction): number => ((holders.get(action)?.size ?? 0) > 0 ? 1 : 0);
  const onKey = (event: KeyboardEvent): void => {
    const action = bindings.get(event.code);
    if (action && !event.repeat) set(`key:${event.code}`, action, event.type === 'keydown');
  };
  const onBlur = (): void => holders.clear();
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  window.addEventListener('blur', onBlur);
  const offTouch = events.on(driveControl, ({ action, pressed }) => {
    if (WALK_ACTIONS.has(action)) set('touch', action, pressed);
  });
  const value: { forward: number; strafe: number } = { forward: 0, strafe: 0 };

  return {
    input() {
      value.forward = held('forward') - held('back');
      value.strafe = held('left') - held('right');
      return value;
    },
    consumeCameraPress() {
      const pressed = cameraPressed;
      cameraPressed = false;
      return pressed;
    },
    dispose() {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', onBlur);
      offTouch();
    },
  };
}
