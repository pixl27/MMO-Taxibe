// Organism: the garage seen by a rider (a receveur) while their driver is inside: no shop, a line
// saying so, and dragging turns the view around the bus, like in the shop.
import { garageLook, garageWatched, type EventBus, type Translator } from '@taxibe/shared';
import { el } from '../atoms/element.ts';

export interface GarageWatch {
  readonly element: HTMLElement;
  dispose(): void;
}

export function createGarageWatch(events: EventBus, i18n: Translator): GarageWatch {
  // Shares the shop's full-screen look (and so stays visible while the rest is hidden)
  const element = el('div', 'garage-screen garage-watch');
  element.hidden = true;
  const view = el('div', 'garage-screen__view');
  let last: { id: number; x: number; y: number } | undefined;
  view.addEventListener('pointerdown', (event) => {
    view.setPointerCapture(event.pointerId);
    last = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  view.addEventListener('pointermove', (event) => {
    if (last?.id !== event.pointerId) return;
    events.emit(garageLook, { dx: event.clientX - last.x, dy: event.clientY - last.y });
    last = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  for (const type of ['pointerup', 'pointercancel'] as const) {
    view.addEventListener(type, () => (last = undefined));
  }
  const top = el('div', 'garage-screen__top');
  top.append(
    el('div', 'garage-screen__title', i18n.t('ui.garage.title')),
    el('div', 'garage-watch__note', i18n.t('ui.garage.watching')),
  );
  element.append(view, top);

  const off = events.on(garageWatched, (inside) => {
    element.hidden = !inside;
    // The mouse may be captured for looking around: free it so the view can be dragged
    if (inside && document.pointerLockElement) document.exitPointerLock();
  });
  return {
    element,
    dispose: off,
  };
}
