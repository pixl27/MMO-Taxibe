// Molecule: a row of big cards scrolled sideways, the chosen one in the middle. Choose with the
// mouse wheel, a tap on a card, a finger swipe (the card left in the middle is chosen), or
// step() from the keyboard.
import type { UiConfig } from '@taxibe/shared';
import { el } from '../atoms/element.ts';
import { nearestCard, stepCard } from '../atoms/carousel-math.ts';

export interface Carousel {
  readonly element: HTMLElement;
  /** Shows these cards (buttons) with one chosen, without calling onChoose. */
  setCards(cards: readonly HTMLButtonElement[], chosen: number): void;
  step(direction: number): void;
  /** One wheel movement anywhere on the screen. */
  wheel(event: WheelEvent): void;
  dispose(): void;
}

export function createCarousel(
  cfg: UiConfig['garage'],
  onChoose: (index: number) => void,
): Carousel {
  const element = el('div', 'garage-carousel');
  let cards: readonly HTMLButtonElement[] = [];
  let chosen = 0;
  let settle: ReturnType<typeof setTimeout> | undefined;
  let lastWheel = 0;

  const mark = (): void =>
    cards.forEach((card, index) => {
      card.classList.toggle('is-chosen', index === chosen);
      card.setAttribute('aria-pressed', String(index === chosen));
    });
  const centre = (behavior: ScrollBehavior): void => {
    const card = cards[chosen];
    if (!card) return;
    const left = card.offsetLeft + card.offsetWidth / 2 - element.clientWidth / 2;
    element.scrollTo({ left, behavior });
  };
  const choose = (index: number): void => {
    if (index < 0) return;
    const changed = index !== chosen;
    chosen = index;
    mark();
    centre('smooth');
    if (changed) onChoose(index);
  };

  // A swipe ended: the card left in the middle is the chosen one. After a smooth scroll made
  // here that is already the chosen card, so nothing changes.
  element.addEventListener('scroll', () => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      const middles = cards.map((card) => card.offsetLeft + card.offsetWidth / 2);
      const index = nearestCard(middles, element.scrollLeft + element.clientWidth / 2);
      if (index !== chosen) choose(index);
    }, cfg.swipeSettleMs);
  });

  return {
    element,
    setCards(next, index) {
      clearTimeout(settle);
      cards = next;
      chosen = stepCard(index, 0, next.length);
      next.forEach((card, i) => card.addEventListener('click', () => choose(i)));
      element.replaceChildren(...next);
      mark();
      centre('instant');
    },
    step: (direction) => choose(stepCard(chosen, direction, cards.length)),
    wheel(event) {
      event.preventDefault();
      // One card per notch: trackpads send many small movements
      const delta = event.deltaY || event.deltaX;
      if (delta === 0 || event.timeStamp - lastWheel < cfg.wheelStepMs) return;
      lastWheel = event.timeStamp;
      choose(stepCard(chosen, Math.sign(delta), cards.length));
    },
    dispose: () => clearTimeout(settle),
  };
}
