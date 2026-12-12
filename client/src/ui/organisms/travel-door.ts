// Organism: the circles that lead to the speed road and back. Stopped in one, a popup offers the
// trip (Enter, or a tap); the screen goes black while the vehicle changes place.
import {
  travelOffered,
  travelRequested,
  type EventBus,
  type Translator,
  type UiConfig,
} from '@taxibe/shared';
import { createDoorPopup } from '../molecules/door-popup.ts';

export interface TravelDoor {
  readonly elements: readonly HTMLElement[];
  dispose(): void;
}

export function createTravelDoor(
  events: EventBus,
  i18n: Translator,
  cfg: UiConfig['garage'],
  travel: UiConfig['travel'],
  touch: boolean,
): TravelDoor {
  let giveUp: ReturnType<typeof setTimeout> | undefined;
  const door = createDoorPopup({
    i18n,
    cfg,
    touch,
    loading: i18n.t('ui.travel.loading'),
    onAccept: () =>
      door.behindBlack(() => {
        // Never stay black if the server refuses or the connection is lost
        giveUp = setTimeout(() => door.reveal(), travel.giveUpMs);
        events.emit(travelRequested, {});
      }),
  });
  const off = events.on(travelOffered, ({ to }) => {
    door.offer(to && i18n.t(`ui.travel.${to}${touch ? 'Touch' : ''}`));
    if (to) return;
    // Out of the circle: arrived
    clearTimeout(giveUp);
    door.reveal();
  });
  return {
    elements: door.elements,
    dispose() {
      clearTimeout(giveUp);
      door.dispose();
      off();
    },
  };
}
