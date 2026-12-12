// Molecule: "press Enter to go in" at a door, and the black screen that hides the change of
// place. Used by the garage and by the circles that lead somewhere else.
import type { Translator, UiConfig } from '@taxibe/shared';
import { el } from '../atoms/element.ts';

export interface DoorPopup {
  /** The popup and the black screen. */
  readonly elements: readonly HTMLElement[];
  /** Text to offer, or undefined to hide the popup. */
  offer(text: string | undefined): void;
  /** Goes black, then runs `change` unseen. Stays black until reveal(). */
  behindBlack(change: () => void): void;
  /** Shows the game again, once the new place has been drawn. */
  reveal(): void;
  dispose(): void;
}

export interface DoorPopupOptions {
  readonly i18n: Translator;
  readonly cfg: Pick<UiConfig['garage'], 'fadeMs' | 'keys'>;
  readonly touch: boolean;
  /** Text of the black screen. */
  readonly loading: string;
  /** The player accepts the offer. */
  readonly onAccept: () => void;
}

export function createDoorPopup(o: DoorPopupOptions): DoorPopup {
  const { cfg } = o;
  const popup = el('button', 'garage-popup');
  popup.type = 'button';
  popup.hidden = true;
  if (!o.touch) popup.append(el('kbd', 'garage-popup__key', o.i18n.t('ui.garage.enterKey')));
  const label = el('span', '');
  popup.append(label);
  const fade = el('div', 'garage-fade', o.loading);
  fade.style.setProperty('--fade', `${cfg.fadeMs}ms`);

  let offered: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const update = (): void => {
    popup.hidden = offered === undefined || timer !== undefined;
    label.textContent = offered ?? '';
  };
  const accept = (): void => {
    if (!popup.hidden) o.onAccept();
  };
  popup.addEventListener('click', accept);
  const onKey = (event: KeyboardEvent): void => {
    if (popup.hidden || event.repeat || event.code !== cfg.keys.enter) return;
    if (event.target instanceof HTMLInputElement) return;
    event.preventDefault();
    accept();
  };
  window.addEventListener('keydown', onKey);

  return {
    elements: [popup, fade],
    offer(text) {
      offered = text;
      update();
    },
    behindBlack(change) {
      if (timer !== undefined) return;
      fade.classList.add('is-black');
      timer = setTimeout(() => {
        timer = undefined;
        change();
        update();
      }, cfg.fadeMs);
      update();
    },
    reveal() {
      // Two frames: the new place is drawn (its first frame is the slow one) before it shows
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (timer === undefined) fade.classList.remove('is-black');
        }),
      );
    },
    dispose() {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    },
  };
}
