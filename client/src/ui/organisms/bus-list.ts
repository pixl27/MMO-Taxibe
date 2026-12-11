// Organism: the bus list (crews, M8). A player who joined in a role other than driver picks the bus
// they ride in: one button per bus whose seat for that role is free, by driver name. Once seated,
// a small button lets them leave to pick another bus. Shows only what crews report
// (seatChoicesChanged, localCrewChanged, seatRefused).
import {
  DRIVER_ROLE,
  leaveSeatRequested,
  localCrewChanged,
  seatChoicesChanged,
  seatRefused,
  seatRequested,
  type EventBus,
  type Translator,
} from '@taxibe/shared';
import { el } from '../atoms/element.ts';

export interface BusList {
  /** The leave button (top-left column) and the list (middle of the screen). */
  readonly elements: readonly HTMLElement[];
  dispose(): void;
}

export function createBusList(events: EventBus, i18n: Translator): BusList {
  const panel = el('div', 'bus-list');
  panel.hidden = true;
  const title = el('div', 'bus-list__title', i18n.t('ui.busList.title'));
  const list = el('div', 'bus-list__list');
  const empty = el('div', 'bus-list__empty', i18n.t('ui.busList.empty'));
  const reason = el('div', 'bus-list__reason');
  panel.append(title, list, empty, reason);
  const leave = el('button', 'bus-list-leave', i18n.t('ui.busList.leave'));
  leave.type = 'button';
  leave.hidden = true;
  leave.addEventListener('click', () => events.emit(leaveSeatRequested, {}));

  const offs = [
    events.on(seatChoicesChanged, (choices) => {
      panel.hidden = choices === undefined;
      if (!choices) {
        reason.textContent = '';
        return;
      }
      // The list needs the mouse: free it from the first-person view
      if (document.pointerLockElement) document.exitPointerLock();
      list.replaceChildren(
        ...choices.buses.map((bus) => {
          const button = el(
            'button',
            'bus-list__bus',
            i18n.t('ui.busList.bus', { driver: bus.driverName }),
          );
          button.type = 'button';
          button.addEventListener('click', () => {
            reason.textContent = '';
            events.emit(seatRequested, { busId: bus.busId });
          });
          return button;
        }),
      );
      empty.hidden = choices.buses.length > 0;
    }),
    events.on(seatRefused, () => (reason.textContent = i18n.t('ui.busList.refused'))),
    events.on(localCrewChanged, (place) => (leave.hidden = !place || place.role === DRIVER_ROLE)),
  ];

  return {
    elements: [leave, panel],
    dispose() {
      for (const off of offs) off();
    },
  };
}
