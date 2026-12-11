// Organism: the garage panel, open while the bus stands at the garage door (a city place),
// listing the skins with their colors; picking one asks the livery module to paint the vehicle. The panel only shows what the livery
// module offers and applies (skinsOffered, skinApplied).
import {
  garageDoorChanged,
  skinApplied,
  skinSelectRequested,
  skinsOffered,
  type EventBus,
  type SkinSummary,
  type Translator,
} from '@taxibe/shared';
import { el } from '../atoms/element.ts';

export interface GaragePanel {
  readonly element: HTMLElement;
  dispose(): void;
}

export function createGaragePanel(events: EventBus, i18n: Translator): GaragePanel {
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

  const offDoor = events.on(garageDoorChanged, (inside) => {
    panel.hidden = !inside;
    // The mouse may be captured for looking around: free it so the skins can be clicked
    if (inside && document.pointerLockElement) document.exitPointerLock();
  });
  close.addEventListener('click', () => (panel.hidden = true));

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
    element: panel,
    dispose() {
      offDoor();
      offOffered();
      offApplied();
    },
  };
}
