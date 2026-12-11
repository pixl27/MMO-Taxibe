// Organism: the mission card. Shows the cooperative mission held: its title, the text the
// cooperative gave, and the loops done; once completed, says so until the next mission.
import { missionChanged, type EventBus, type Translator } from '@taxibe/shared';
import { el } from '../atoms/element.ts';

export interface MissionCard {
  readonly element: HTMLElement;
  dispose(): void;
}

export function createMissionCard(events: EventBus, i18n: Translator): MissionCard {
  const element = el('div', 'mission-card');
  const title = el('div', 'mission-card__title');
  const text = el('div', 'mission-card__text');
  const progress = el('div', 'mission-card__progress');
  element.append(title, text, progress);
  element.hidden = true;

  const off = events.on(missionChanged, (view) => {
    element.hidden = view === null;
    if (!view) return;
    element.classList.toggle('is-completed', view.completed);
    title.textContent = i18n.t('ui.mission.title', { title: i18n.t(view.titleKey) });
    text.textContent = i18n.t(view.textKey);
    progress.textContent = view.completed
      ? i18n.t('ui.mission.completed')
      : i18n.t('ui.mission.loops', { done: view.loopsDone, loops: view.loops });
  });
  return { element, dispose: off };
}
