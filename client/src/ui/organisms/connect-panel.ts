// Organism: the start box. Once the vehicle is ready, asks for a name and offers to play online
// (connectRequested) or offline; then shows the connection status. The server checks the name
// (rule 16); a refused name or a failed join brings the box back with the reason.
import {
  connectionStatusChanged,
  connectRequested,
  vehicleSpawned,
  type EventBus,
  type Translator,
  type UiConfig,
} from '@taxibe/shared';
import { el } from '../atoms/element.ts';

export interface ConnectPanel {
  /** The start box and the status line. */
  readonly elements: readonly HTMLElement[];
  dispose(): void;
}

export function createConnectPanel(
  events: EventBus,
  i18n: Translator,
  cfg: UiConfig['connect'],
): ConnectPanel {
  const box = el('form', 'connect');
  box.hidden = true;
  const title = el('div', 'connect__title', i18n.t('ui.connect.title'));
  const name = el('input', 'connect__name');
  name.type = 'text';
  name.autocomplete = 'username';
  name.placeholder = i18n.t('ui.connect.name');
  name.value = localStorage.getItem(cfg.nameStorageKey) ?? '';
  const online = el('button', 'connect__online', i18n.t('ui.connect.online'));
  online.type = 'submit';
  const offline = el('button', 'connect__offline', i18n.t('ui.connect.offline'));
  offline.type = 'button';
  const reason = el('div', 'connect__reason');
  box.append(title, name, online, offline, reason);
  const status = el('div', 'connect-status');
  status.hidden = true;

  // Typing a name must not drive the vehicle or open the garage (they listen on window)
  const keepKeys = (e: KeyboardEvent): void => e.stopPropagation();
  name.addEventListener('keydown', keepKeys);
  name.addEventListener('keyup', keepKeys);

  box.addEventListener('submit', (e) => {
    e.preventDefault();
    const typed = name.value.trim();
    localStorage.setItem(cfg.nameStorageKey, typed);
    reason.textContent = '';
    box.hidden = true;
    name.blur();
    events.emit(connectRequested, { name: typed });
  });
  offline.addEventListener('click', () => {
    box.hidden = true;
  });

  let asked = false;
  const offSpawned = events.on(vehicleSpawned, () => {
    if (asked) return;
    asked = true;
    box.hidden = false;
    name.focus();
  });
  const offStatus = events.on(connectionStatusChanged, (s) => {
    status.hidden = s.status === 'offline';
    status.textContent = i18n.t('ui.connect.status', {
      status: i18n.t(`networking.status.${s.status}`),
    });
    if (s.status === 'failed') {
      // Back to the box, with the reason (e.g. a name the server refused)
      status.hidden = true;
      reason.textContent = i18n.t(s.reasonKey ?? 'networking.errors.joinFailed');
      box.hidden = false;
    }
  });

  return {
    elements: [box, status],
    dispose() {
      offSpawned();
      offStatus();
    },
  };
}
