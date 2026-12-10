// Molecule: keyboard help (PC only) and the "click to drive" hint while the mouse is free.
import type { Translator } from '@taxibe/shared';
import { el } from '../atoms/element.ts';

export interface HelpBar {
  readonly element: HTMLElement;
  dispose(): void;
}

export function createHelpBar(i18n: Translator): HelpBar {
  const element = el('div', 'help-bar');
  const keys = el('div', 'help-bar__keys', i18n.t('ui.keyboardHelp'));
  const hint = el('div', 'help-bar__hint', i18n.t('ui.clickToDrive'));
  element.append(keys, hint);
  const update = (): void => {
    hint.hidden = document.pointerLockElement !== null;
  };
  document.addEventListener('pointerlockchange', update);
  update();
  return {
    element,
    dispose: () => document.removeEventListener('pointerlockchange', update),
  };
}
