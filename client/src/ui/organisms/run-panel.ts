// Organism: the bus run panel. Free or working status; at the terminus the route offer with an
// accept button; while working the next stop, who gets off there and who waits.
import {
  runAcceptRequested,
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
  const accept = el('button', 'run-panel__accept', i18n.t('ui.run.accept'));
  accept.type = 'button';
  accept.addEventListener('click', () => events.emit(runAcceptRequested, undefined));
  element.append(status, line1, line2, accept);
  element.hidden = true;

  const stopName = (stop: number): string =>
    stop === 0 ? i18n.t('ui.run.terminus') : i18n.t('ui.run.stopName', { number: stop });

  const show = (view: RunView): void => {
    element.hidden = false;
    const working = view.status === 'working';
    element.classList.toggle('is-working', working);
    status.textContent = i18n.t(working ? 'ui.run.working' : 'ui.run.free');
    accept.hidden = !view.canAccept;
    if (working && view.nextStop !== null) {
      line1.textContent = i18n.t('ui.run.nextStop', { stop: stopName(view.nextStop) });
      line2.textContent = `${i18n.t('ui.run.exchange', {
        off: view.gettingOff,
        waiting: view.waitingThere,
      })} · ${i18n.t('ui.run.onBoard', { riders: view.riders, cap: view.busCap })}`;
    } else {
      line1.textContent = view.canAccept
        ? i18n.t('ui.run.offer', { stops: view.stops })
        : i18n.t('ui.run.goToTerminus');
      line2.textContent =
        view.delivered > 0 ? i18n.t('ui.run.delivered', { delivered: view.delivered }) : '';
    }
  };
  const off = events.on(runChanged, show);
  return { element, dispose: off };
}
