// Organism: the bus run panel, shown while a route is assigned (a cooperative mission). Free
// until the run starts at the terminus; while working the next stop, who gets off there and who
// waits. Hidden in free roam.
import {
  runAssigned,
  runChanged,
  type EventBus,
  type RunView,
  type Translator,
} from '@taxibe/shared';
import { el } from '../atoms/element.ts';

export interface RunPanel {
  readonly element: HTMLElement;
  dispose(): void;
}

export function createRunPanel(events: EventBus, i18n: Translator): RunPanel {
  const element = el('div', 'run-panel');
  const status = el('div', 'run-panel__status');
  const line1 = el('div', 'run-panel__line');
  const line2 = el('div', 'run-panel__line');
  element.append(status, line1, line2);
  element.hidden = true;

  const stopName = (stop: number): string =>
    stop === 0 ? i18n.t('ui.run.terminus') : i18n.t('ui.run.stopName', { number: stop });

  const show = (view: RunView): void => {
    element.hidden = false;
    const working = view.status === 'working';
    element.classList.toggle('is-working', working);
    status.textContent = i18n.t(working ? 'ui.run.working' : 'ui.run.free');
    if (working && view.nextStop !== null) {
      line1.textContent = i18n.t('ui.run.nextStop', { stop: stopName(view.nextStop) });
      line2.textContent = `${i18n.t('ui.run.exchange', {
        off: view.gettingOff,
        waiting: view.waitingThere,
      })} · ${i18n.t('ui.run.onBoard', { riders: view.riders, cap: view.busCap })}`;
    } else {
      line1.textContent = i18n.t('ui.run.goToTerminus');
      line2.textContent =
        view.delivered > 0 ? i18n.t('ui.run.delivered', { delivered: view.delivered }) : '';
    }
  };
  const offs = [
    events.on(runChanged, show),
    events.on(runAssigned, (assignment) => {
      if (assignment === null) element.hidden = true;
    }),
  ];
  return {
    element,
    dispose() {
      for (const off of offs) off();
    },
  };
}
