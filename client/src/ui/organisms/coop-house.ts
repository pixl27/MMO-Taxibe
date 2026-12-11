// Organism: the cooperative house panel, open while the bus stands at the house door. Outside a
// cooperative: the cooperatives to join. Inside one: its missions to take (or the one held, to
// cancel) and leaving the cooperative. The panel only shows what the coops module offers
// (coopHouseChanged) and asks it to change things.
import {
  coopHouseChanged,
  coopJoinRequested,
  coopLeaveRequested,
  missionCancelRequested,
  missionTakeRequested,
  type CoopHouseView,
  type EventBus,
  type Translator,
} from '@taxibe/shared';
import { el } from '../atoms/element.ts';

export interface CoopHousePanel {
  readonly element: HTMLElement;
  dispose(): void;
}

export function createCoopHousePanel(events: EventBus, i18n: Translator): CoopHousePanel {
  const element = el('div', 'coop-house');
  element.hidden = true;
  const title = el('div', 'coop-house__title');
  const body = el('div', 'coop-house__body');
  const close = el('button', 'coop-house__close', i18n.t('ui.coop.close'));
  close.type = 'button';
  close.addEventListener('click', () => (element.hidden = true));
  element.append(title, body, close);

  const button = (text: string, onClick: () => void, extra = ''): HTMLButtonElement => {
    const b = el('button', `coop-house__button ${extra}`.trim(), text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  };

  const render = (view: CoopHouseView): void => {
    body.replaceChildren();
    const coop = view.coops.find((c) => c.id === view.memberOf);
    if (!coop) {
      title.textContent = i18n.t('ui.coop.title');
      body.append(el('div', 'coop-house__hint', i18n.t('ui.coop.chooseCoop')));
      for (const c of view.coops) {
        const row = el('div', 'coop-house__row');
        row.append(
          el('span', 'coop-house__name', i18n.t(c.nameKey)),
          button(i18n.t('ui.coop.join'), () => events.emit(coopJoinRequested, { coopId: c.id })),
        );
        body.append(row);
      }
      return;
    }
    title.textContent = i18n.t(coop.nameKey);
    body.append(el('div', 'coop-house__hint', i18n.t('ui.coop.missions')));
    for (const m of view.missions) {
      const held = m.id === view.activeMission;
      const row = el('div', `coop-house__mission${held ? ' is-held' : ''}`);
      row.append(
        el('div', 'coop-house__name', i18n.t(m.titleKey)),
        el('div', 'coop-house__loops', i18n.t('ui.coop.loops', { loops: m.loops })),
      );
      if (held) {
        row.append(
          button(i18n.t('ui.coop.cancel'), () => events.emit(missionCancelRequested, undefined)),
        );
      } else if (view.activeMission === null) {
        row.append(
          button(i18n.t('ui.coop.take'), () =>
            events.emit(missionTakeRequested, { missionId: m.id }),
          ),
        );
      }
      body.append(row);
    }
    body.append(
      button(
        i18n.t('ui.coop.leave'),
        () => events.emit(coopLeaveRequested, undefined),
        'coop-house__leave',
      ),
    );
  };

  let wasOpen = false;
  const off = events.on(coopHouseChanged, (view) => {
    if (!view) {
      element.hidden = true;
      wasOpen = false;
      return;
    }
    render(view);
    if (wasOpen) return; // a change while inside: keep it closed if the player closed it
    wasOpen = true;
    element.hidden = false;
    // The mouse may be captured for looking around: free it so the buttons can be clicked
    if (document.pointerLockElement) document.exitPointerLock();
  });
  return { element, dispose: off };
}
