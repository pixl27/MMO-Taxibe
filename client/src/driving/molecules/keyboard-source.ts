// Molecule: feeds keyboard keys into a DriveInput.
import type { DrivingConfig } from '@taxibe/shared';
import { keyBindings } from '../atoms/keyboard.ts';
import type { DriveInput } from './drive-input.ts';

export function attachKeyboard(input: DriveInput, keyboard: DrivingConfig['keyboard']): () => void {
  const bindings = keyBindings(keyboard);
  const onKey = (event: KeyboardEvent): void => {
    const action = bindings.get(event.code);
    if (!action || event.repeat) return;
    event.preventDefault();
    input.set(`key:${event.code}`, action, event.type === 'keydown');
  };
  const onBlur = (): void => input.clear();
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  window.addEventListener('blur', onBlur);
  return () => {
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('keyup', onKey);
    window.removeEventListener('blur', onBlur);
  };
}
