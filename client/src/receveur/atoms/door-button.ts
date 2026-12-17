// Atom: the door button, shown while the receveur can step out of the bus or back in, with a
// short note under it (the bus is moving, go back to the door, the bus is leaving). A plain
// element over the canvas; a click or a tap steps through the door, like the door key.
export interface DoorButtonView {
  /** The button's label, or undefined to hide it. */
  readonly label: string | undefined;
  /** False: shown but greyed out (e.g. the bus is moving). */
  readonly enabled: boolean;
  /** A note under the button (or alone when the button is hidden); '' for none. */
  readonly note: string;
}

export interface DoorButton {
  show(view: DoorButtonView): void;
  dispose(): void;
}

export function createDoorButton(canvas: HTMLCanvasElement, onPress: () => void): DoorButton {
  const box = document.createElement('div');
  box.className = 'receveur-door';
  Object.assign(box.style, {
    position: 'absolute',
    left: '50%',
    bottom: '24%',
    transform: 'translateX(-50%)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    pointerEvents: 'none',
    font: '600 15px system-ui, sans-serif',
    color: '#fff',
    textShadow: '0 1px 2px #000',
  });
  const button = document.createElement('button');
  button.type = 'button';
  Object.assign(button.style, {
    pointerEvents: 'auto',
    padding: '10px 18px',
    border: '2px solid #fff',
    borderRadius: '8px',
    background: 'rgba(0, 0, 0, 0.55)',
    color: 'inherit',
    font: 'inherit',
  });
  // Don't let the press reach the canvas (it would capture the pointer or collect)
  button.addEventListener('pointerdown', (event) => event.stopPropagation());
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    onPress();
  });
  const note = document.createElement('div');
  box.append(button, note);
  box.hidden = true;
  canvas.parentElement?.append(box);
  let last = '';
  return {
    show(view) {
      const key = `${view.label ?? ''}|${view.enabled}|${view.note}`;
      if (key === last) return;
      last = key;
      box.hidden = view.label === undefined && view.note === '';
      button.hidden = view.label === undefined;
      button.textContent = view.label ?? '';
      button.disabled = !view.enabled;
      button.style.opacity = view.enabled ? '1' : '0.5';
      note.textContent = view.note;
      note.hidden = view.note === '';
    },
    dispose: () => box.remove(),
  };
}
