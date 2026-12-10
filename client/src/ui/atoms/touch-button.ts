// Atom: a round touch button. Several can be held at once (multitouch), and a finger sliding
// from one button onto another presses the new one (e.g. from left to right steering).
import { el } from './element.ts';

export interface TouchButton {
  readonly element: HTMLButtonElement;
}

export function createTouchButton(
  label: string,
  modifiers: readonly string[],
  onChange: (pressed: boolean) => void,
): TouchButton {
  const element = el(
    'button',
    ['touch-button', ...modifiers.map((m) => `touch-button--${m}`)].join(' '),
    label,
  );
  element.type = 'button';
  const pointers = new Set<number>();
  const update = (): void => {
    const pressed = pointers.size > 0;
    if (pressed === element.classList.contains('is-pressed')) return;
    element.classList.toggle('is-pressed', pressed);
    onChange(pressed);
  };
  const press = (e: PointerEvent): void => {
    e.preventDefault();
    pointers.add(e.pointerId);
    update();
  };
  const release = (e: PointerEvent): void => {
    pointers.delete(e.pointerId);
    update();
  };
  element.addEventListener('pointerdown', (e) => {
    // Touch pointers stick to the first element by default; let them move to other buttons
    if (element.hasPointerCapture(e.pointerId)) element.releasePointerCapture(e.pointerId);
    press(e);
  });
  element.addEventListener('pointerenter', (e) => {
    if (e.buttons > 0) press(e);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel'] as const) {
    element.addEventListener(type, release);
  }
  element.addEventListener('contextmenu', (e) => e.preventDefault());
  return { element };
}
