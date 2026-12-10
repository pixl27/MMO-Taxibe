// Organism: on-screen driving controls for phones. Each button sends `driveControl` events;
// the driving module merges them with the keyboard.
import { driveControl, type DriveAction, type EventBus, type Translator } from '@taxibe/shared';
import { el } from '../atoms/element.ts';
import { createTouchButton } from '../atoms/touch-button.ts';

/** Button layout: action, size and screen corner. Positions within a corner come from CSS. */
const BUTTONS: readonly { action: DriveAction; modifiers: readonly string[] }[] = [
  { action: 'left', modifiers: ['big', 'left'] },
  { action: 'right', modifiers: ['big', 'right'] },
  { action: 'forward', modifiers: ['big', 'forward'] },
  { action: 'back', modifiers: ['big', 'back'] },
  { action: 'handbrake', modifiers: ['small', 'handbrake'] },
  { action: 'camera', modifiers: ['small', 'camera'] },
  { action: 'reset', modifiers: ['small', 'reset'] },
];

export function createTouchControls(events: EventBus, i18n: Translator): HTMLElement {
  const element = el('div', 'touch-controls');
  for (const { action, modifiers } of BUTTONS) {
    const button = createTouchButton(i18n.t(`ui.touch.${action}`), modifiers, (pressed) =>
      events.emit(driveControl, { action, pressed }),
    );
    element.append(button.element);
  }
  return element;
}
