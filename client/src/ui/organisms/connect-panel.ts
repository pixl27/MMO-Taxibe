// Organism: the start box. Once the vehicle is ready, asks for a name and, when other roles than
// the driver are registered (crews, M8), a role; offers to play online (connectRequested, with
// the role as the crew choice) or offline; then shows the connection status. The server checks the name
// (rule 16); a refused name or a failed join brings the box back with the reason. While a
// reloaded tab takes its held seat back (Networking), the box stays hidden; it shows if that fails.
import {
  connectionStatusChanged,
  connectRequested,
  vehicleSpawned,
  type EventBus,
  type Translator,
  type UiConfig,
} from '@taxibe/shared';
import { crewRoles } from '../../crew/index.ts';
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
  // One button per role, shown when there is a choice; the first (the driver) is picked
  const roles = el('div', 'connect__roles');
  roles.setAttribute('role', 'radiogroup');
  let role: string | undefined;
  const showRoles = (): void => {
    const offered = crewRoles();
    roles.replaceChildren();
    roles.hidden = offered.length < 2;
    role = offered[0]?.id;
    for (const definition of offered) {
      const pick = el('button', 'connect__role', i18n.t(definition.nameKey));
      pick.type = 'button';
      pick.setAttribute('role', 'radio');
      const mark = (): void => {
        for (const other of roles.children)
          other.setAttribute('aria-checked', String(other === pick));
      };
      pick.addEventListener('click', () => {
        role = definition.id;
        mark();
      });
      roles.append(pick);
      if (definition.id === role) mark();
    }
  };
  box.append(title, name, roles, online, offline, reason);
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
    // No crew choice at all in a drivers-only game (the server makes everyone a driver)
    events.emit(connectRequested, roles.hidden ? { name: typed } : { name: typed, crew: { role } });
  });
  offline.addEventListener('click', () => {
    box.hidden = true;
  });

  let asked = false;
  /** A session is starting or running (joined from the box, or a held seat taken back). */
  let inSession = false;
  const ask = (): void => {
    showRoles();
    box.hidden = false;
    name.focus();
  };
  const offSpawned = events.on(vehicleSpawned, () => {
    if (asked) return;
    asked = true;
    if (!inSession) ask();
  });
  const offStatus = events.on(connectionStatusChanged, (s) => {
    const wasInSession = inSession;
    inSession = s.status !== 'offline' && s.status !== 'failed';
    if (inSession) box.hidden = true;
    // Back offline (e.g. the held seat was gone): ask again
    else if (s.status === 'offline' && wasInSession && asked) ask();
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
