// Molecule: the door key (config receveur.json door.key): one press steps out of the bus or back
// in. Ignored while typing in a text field (chat, names).
export function attachDoorKey(code: string, onPress: () => void): () => void {
  const onKey = (event: KeyboardEvent): void => {
    if (event.code !== code || event.repeat) return;
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    onPress();
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}

/** A key code as shown to players: KeyE → E, Digit1 → 1. */
export function keyLabel(code: string): string {
  return code.replace(/^(Key|Digit)/, '');
}
