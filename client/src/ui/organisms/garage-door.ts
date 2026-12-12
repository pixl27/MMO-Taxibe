// Organism: the way in and out of the garage. At the door a popup offers to go in (Enter, or a
// tap); then the screen goes black while the garage level replaces the city, and back the same
// way. Shows `garageChanged`, sends garageEnterRequested; leaving is asked by the garage screen
// through `leave()`.
import {
  garageChanged,
  garageDoorChanged,
  garageEnterRequested,
  garageLeaveRequested,
  type EventBus,
  type Translator,
  type UiConfig,
} from '@taxibe/shared';
import { createDoorPopup } from '../molecules/door-popup.ts';

export interface GarageDoor {
  /** The popup and the black screen. */
  readonly elements: readonly HTMLElement[];
  leave(): void;
  dispose(): void;
}

export function createGarageDoor(
  events: EventBus,
  i18n: Translator,
  cfg: UiConfig['garage'],
  touch: boolean,
): GarageDoor {
  const door = createDoorPopup({
    i18n,
    cfg,
    touch,
    loading: i18n.t('ui.garage.loading'),
    onAccept: () => door.behindBlack(() => events.emit(garageEnterRequested, {})),
  });
  let atDoor = false;
  let inside = false;
  const update = (): void =>
    door.offer(
      atDoor && !inside ? i18n.t(touch ? 'ui.garage.enterTouch' : 'ui.garage.enter') : undefined,
    );
  const offs = [
    events.on(garageDoorChanged, (value) => {
      atDoor = value;
      update();
    }),
    events.on(garageChanged, (value) => {
      inside = value;
      update();
      door.reveal();
    }),
  ];
  return {
    elements: door.elements,
    leave: () => door.behindBlack(() => events.emit(garageLeaveRequested, {})),
    dispose() {
      door.dispose();
      for (const off of offs) off();
    },
  };
}
