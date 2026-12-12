// Molecule: the levels of a part, lowest first, as many as the car has: those owned are filled,
// the one on offer is outlined.
import type { PartView, Translator } from '@taxibe/shared';
import { el } from '../atoms/element.ts';

export interface LevelTrack {
  readonly element: HTMLElement;
  update(part: PartView | undefined): void;
}

export function createLevelTrack(i18n: Translator): LevelTrack {
  const element = el('ol', 'level-track');
  return {
    element,
    update(part) {
      element.hidden = part === undefined;
      const offered = part?.offer?.action === 'buy' ? part.offer.level : 0;
      element.replaceChildren(
        ...(part?.tierKeys ?? []).map((key, index) => {
          const level = index + 1;
          const step = el('li', 'level-track__level', i18n.t(key));
          step.classList.toggle('is-owned', level <= part!.level);
          step.classList.toggle('is-offered', level === offered);
          if (level === part!.level) step.setAttribute('aria-current', 'step');
          return step;
        }),
      );
    },
  };
}

/** Small marks for a card: one per level, filled up to the level owned. */
export function levelMarks(part: PartView): HTMLElement {
  const marks = el('span', 'garage-card__levels');
  marks.setAttribute('aria-hidden', 'true');
  part.tierKeys.forEach((_, index) => {
    marks.append(el('span', index < part.level ? 'is-owned' : ''));
  });
  return marks;
}
