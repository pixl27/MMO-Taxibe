// Organism: traffic rules on screen. `signal` shows the speed limit (red while too fast) and the
// next stop sign or traffic light with its distance; `notice` tells the crew about an offense and
// its fine for a few seconds.
import {
  offenseFined,
  roadSignalChanged,
  type EventBus,
  type RoadSignalView,
  type Translator,
  type UiConfig,
} from '@taxibe/shared';
import { el } from '../atoms/element.ts';

export interface TrafficPanel {
  readonly signal: HTMLElement;
  readonly notice: HTMLElement;
  dispose(): void;
}

export function createTrafficPanel(
  events: EventBus,
  i18n: Translator,
  cfg: UiConfig['traffic'],
): TrafficPanel {
  const signal = el('div', 'road-signal');
  const limit = el('span', 'road-signal__limit');
  limit.title = i18n.t('traffic.limit');
  const ahead = el('span', 'road-signal__ahead');
  const sign = el('span', 'road-signal__sign');
  const text = el('span', 'road-signal__text');
  ahead.append(sign, text);
  signal.append(limit, ahead);
  signal.hidden = true;

  const notice = el('div', 'offense-notice');
  notice.setAttribute('role', 'alert');
  notice.hidden = true;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const show = (view: RoadSignalView | null): void => {
    signal.hidden = view === null;
    if (!view) return;
    limit.textContent = String(view.limitKmh);
    signal.classList.toggle('is-too-fast', view.tooFast);
    ahead.hidden = !view.ahead;
    if (!view.ahead) return;
    const { kind, meters } = view.ahead;
    sign.dataset['kind'] = kind;
    sign.textContent = kind === 'stop' ? 'STOP' : '';
    text.textContent = i18n.t(`traffic.ahead.${kind}`, { meters });
  };

  const offs = [
    events.on(roadSignalChanged, show),
    events.on(offenseFined, ({ offense, fineAriary }) => {
      notice.replaceChildren(
        el('strong', 'offense-notice__offense', i18n.t(`traffic.offenses.${offense}`)),
        el(
          'span',
          'offense-notice__fine',
          fineAriary > 0
            ? i18n.t('traffic.fine', { amount: fineAriary.toLocaleString('fr-FR') })
            : i18n.t('traffic.noFine'),
        ),
      );
      notice.hidden = false;
      clearTimeout(timer);
      timer = setTimeout(() => (notice.hidden = true), cfg.noticeMs);
    }),
  ];
  return {
    signal,
    notice,
    dispose() {
      clearTimeout(timer);
      for (const off of offs) off();
    },
  };
}
