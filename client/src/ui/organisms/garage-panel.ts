// Organism: the garage. A button (and keys) opens a panel listing the skins with their colors;
// picking one asks the livery module to paint the vehicle. The panel only shows what the livery
// module offers and applies (skinsOffered, skinApplied).
import {
  garageOpened,
  skinApplied,
  skinSelectRequested,
  skinsOffered,
  type EventBus,
  type SkinSummary,
  type Translator,
  type UiConfig,
} from '@taxibe/shared';
import { el } from '../atoms/element.ts';

export interface GaragePanel {
  /** The open button and the panel. */
  readonly elements: readonly HTMLElement[];
  dispose(): void;
}

export function createGaragePanel(
  events: EventBus,
  i18n: Translator,
  cfg: UiConfig['garage'],
): GaragePanel {
  const open = el('button', 'garage-open', i18n.t('ui.garage.open'));
  open.type = 'button';
  const panel = el('div', 'garage');
  panel.hidden = true;
  const title = el('div', 'garage__title', i18n.t('ui.garage.title'));
  const list = el('div', 'garage__list');
  const close = el('button', 'garage__close', i18n.t('ui.garage.close'));
  close.type = 'button';
  panel.append(title, list, close);

  const cards = new Map<string, HTMLButtonElement>();
  const mark = (id: string): void => {
    for (const [cardId, card] of cards) card.classList.toggle('is-selected', cardId === id);
  };
  const card = (skin: SkinSummary): HTMLButtonElement => {
    const button = el('button', 'garage__skin');
    button.type = 'button';
    const swatch = el('span', 'garage__swatch');
    swatch.style.setProperty('--paint', skin.swatch[0]);
    swatch.style.setProperty('--paint2', skin.swatch[1]);
    button.append(swatch, el('span', 'garage__name', i18n.t(skin.nameKey)));
    button.addEventListener('click', () => events.emit(skinSelectRequested, { id: skin.id }));
    return button;
  };

  let isOpen = false;
  const setOpen = (value: boolean): void => {
    isOpen = value;
    panel.hidden = !value;
    open.hidden = value;
    if (!value) return;
    // The mouse may be captured for looking around: free it so the skins can be clicked
    if (document.pointerLockElement) document.exitPointerLock();
    events.emit(garageOpened, undefined);
  };
  open.addEventListener('click', () => setOpen(true));
  close.addEventListener('click', () => setOpen(false));
  const onKey = (event: KeyboardEvent): void => {
    if (event.repeat || !cfg.toggleKeys.includes(event.code)) return;
    setOpen(!isOpen);
  };
  window.addEventListener('keydown', onKey);

  const offOffered = events.on(skinsOffered, ({ skins, selected }) => {
    list.replaceChildren();
    cards.clear();
    for (const skin of skins) {
      const button = card(skin);
      cards.set(skin.id, button);
      list.append(button);
    }
    mark(selected);
  });
  const offApplied = events.on(skinApplied, ({ id }) => mark(id));

  return {
    elements: [open, panel],
    dispose() {
      window.removeEventListener('keydown', onKey);
      offOffered();
      offApplied();
    },
  };
}
