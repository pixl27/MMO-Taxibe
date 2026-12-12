// Organism: the full-screen garage shop over the garage level. A bar of sections at the top
// (those this car has parts for, then the skins), the vehicle's bars on the right, and at the bottom a carousel of the
// section's parts or skins with what the chosen one does, its levels, the next one to buy (or
// the part to fit back) and a button to take it off. Choosing a part
// previews its numbers; choosing a skin paints it at once (skins are free). Dragging turns the
// view. Only shows what upkeep and livery computed, and sends their request events.
import {
  garageChanged,
  garageLook,
  garageSectionShown,
  partRefused,
  partRequested,
  partsShopChanged,
  skinSelectRequested,
  skinsOffered,
  type EventBus,
  type GarageSection,
  type PartsShopView,
  type PartView,
  type SkinSummary,
  type Translator,
  type UiConfig,
} from '@taxibe/shared';
import { stepAround } from '../atoms/carousel-math.ts';
import { el } from '../atoms/element.ts';
import { createCarousel } from '../molecules/carousel.ts';
import { createLevelTrack, levelMarks } from '../molecules/level-track.ts';
import { createStatBars } from '../molecules/stat-bars.ts';

export interface GarageScreen {
  readonly element: HTMLElement;
  dispose(): void;
}

export interface GarageScreenOptions {
  readonly events: EventBus;
  readonly i18n: Translator;
  readonly cfg: UiConfig['garage'];
  readonly touch: boolean;
  readonly onLeave: () => void;
}

function button(className: string, text: string): HTMLButtonElement {
  const node = el('button', className, text);
  node.type = 'button';
  return node;
}

export function createGarageScreen(o: GarageScreenOptions): GarageScreen {
  const { events, i18n, cfg } = o;
  const element = el('div', 'garage-screen');
  element.hidden = true;

  const money = el('div', 'garage-screen__money');
  const leave = button('garage-screen__leave', i18n.t('ui.garage.leave'));
  const sections = el('div', 'garage-screen__sections');
  const bars = createStatBars(i18n);
  const name = el('div', 'garage-screen__name');
  const text = el('div', 'garage-screen__text');
  const warning = el('div', 'garage-screen__warning');
  warning.setAttribute('role', 'status');
  const levels = createLevelTrack(i18n);
  const act = button('garage-screen__action', '');
  const remove = button('garage-screen__remove', '');
  const actions = el('div', 'garage-screen__actions');
  actions.append(act, remove);
  const info = el('div', 'garage-screen__info');
  info.append(name, levels.element, text, warning, actions);

  let shop: PartsShopView | undefined;
  let skins: readonly SkinSummary[] = [];
  let skin = '';
  let section: GarageSection = 'skins';
  /** The chosen part of each section, kept when coming back to it. */
  const chosenPart = new Map<GarageSection, string>();
  let refusal = '';

  const ariary = (amount: number): string =>
    i18n.t('ui.garage.ariary', { amount: amount.toLocaleString('fr-FR') });
  const names = (keys: readonly string[]): string => keys.map((key) => i18n.t(key)).join(', ');
  const partsShown = (): readonly PartView[] =>
    shop?.parts.filter((part) => part.category === section) ?? [];
  const currentPart = (): PartView | undefined => {
    const parts = partsShown();
    return parts.find((part) => part.id === chosenPart.get(section)) ?? parts[0];
  };
  const tooDear = ({ offer }: PartView): boolean =>
    offer?.action === 'buy' && shop?.balance !== undefined && shop.balance < offer.priceAriary;
  /** Name of a level of a part (from 1). */
  const tierOf = (part: PartView, level: number): string => i18n.t(part.tierKeys[level - 1] ?? '');

  const carousel = createCarousel(cfg, (index) => {
    refusal = '';
    if (section === 'skins') {
      const next = skins[index];
      if (!next) return;
      skin = next.id;
      events.emit(skinSelectRequested, { id: next.id });
    } else {
      const next = partsShown()[index];
      if (next) chosenPart.set(section, next.id);
    }
    showChosen();
  });

  const partCard = (part: PartView): HTMLButtonElement => {
    const card = button(`garage-card is-${part.state}`, '');
    const { offer } = part;
    let status = i18n.t('ui.garage.states.max');
    if (part.state === 'locked' || part.state === 'owned') {
      status = i18n.t(`ui.garage.states.${part.state}`);
    } else if (offer?.action === 'buy') {
      status = `${tierOf(part, offer.level)} · ${ariary(offer.priceAriary)}`;
    }
    card.append(
      el('span', 'garage-card__name', i18n.t(part.nameKey)),
      levelMarks(part),
      el('span', 'garage-card__status', status),
    );
    return card;
  };
  const skinCard = (summary: SkinSummary): HTMLButtonElement => {
    const card = button('garage-card', '');
    const swatch = el('span', 'garage-card__swatch');
    swatch.style.setProperty('--paint', summary.swatch[0]);
    swatch.style.setProperty('--paint2', summary.swatch[1]);
    card.append(swatch, el('span', 'garage-card__name', i18n.t(summary.nameKey)));
    return card;
  };

  const missingName = ({ nameKey, tierKey }: PartView['missing'][number]): string =>
    tierKey
      ? i18n.t('ui.garage.levelOf', { part: i18n.t(nameKey), tier: i18n.t(tierKey) })
      : i18n.t(nameKey);

  /** What the chosen card does: text, warnings, action, bars. */
  function showChosen(): void {
    const part = section === 'skins' ? undefined : currentPart();
    const offer = part?.offer;
    const current = skins.find((s) => s.id === skin);
    name.textContent = i18n.t(part?.nameKey ?? current?.nameKey ?? 'ui.garage.sections.skins');
    text.textContent = part ? i18n.t(part.textKey) : i18n.t('ui.garage.skinHint');
    const warnings = part
      ? [
          part.missing.length > 0 &&
            i18n.t('ui.garage.missing', { parts: part.missing.map(missingName).join(', ') }),
          part.comesOff.length > 0 && i18n.t('ui.garage.comesOff', { parts: names(part.comesOff) }),
          tooDear(part) && i18n.t('ui.garage.refused.noMoney'),
        ]
      : [];
    warning.textContent = refusal || warnings.filter(Boolean).join(' · ');
    levels.update(part);
    act.hidden = !offer;
    if (part && offer) {
      act.textContent =
        offer.action === 'buy'
          ? i18n.t('ui.garage.actions.buy', { tier: tierOf(part, offer.level) })
          : i18n.t('ui.garage.actions.fit');
      act.disabled = tooDear(part);
    }
    remove.hidden = part?.state !== 'fitted';
    remove.textContent = part?.removedWith.length
      ? i18n.t('ui.garage.actions.removeWith', { parts: names(part.removedWith) })
      : i18n.t('ui.garage.actions.remove');
    if (shop) {
      const reachable = shop.parts.flatMap(({ after }) => (after ? [after] : []));
      bars.update(shop.stats, part?.after, [shop.stats, ...reachable]);
    }
  }

  function showSection(): void {
    for (const { id, tab } of tabs) {
      tab.classList.toggle('is-chosen', id === section);
      tab.setAttribute('aria-pressed', String(id === section));
      if (id === section) tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    if (section === 'skins') {
      const chosen = skins.findIndex((s) => s.id === skin);
      carousel.setCards(skins.map(skinCard), chosen);
    } else {
      const parts = partsShown();
      const chosen = currentPart();
      carousel.setCards(parts.map(partCard), chosen ? parts.indexOf(chosen) : 0);
    }
    showChosen();
  }

  const openSection = (next: GarageSection): void => {
    section = next;
    refusal = '';
    events.emit(garageSectionShown, next);
    showSection();
  };
  /** One tab per section this car has. */
  let tabs: readonly { readonly id: GarageSection; readonly tab: HTMLButtonElement }[] = [];
  const buildTabs = (ids: readonly GarageSection[]): void => {
    if (ids.join() === tabs.map(({ id }) => id).join()) return;
    tabs = ids.map((id) => {
      const tab = button('garage-screen__section', i18n.t(`ui.garage.sections.${id}`));
      tab.addEventListener('click', () => openSection(id));
      return { id, tab };
    });
    sections.replaceChildren(...tabs.map(({ tab }) => tab));
  };
  buildTabs(['skins']);
  const stepSection = (step: number): void => {
    const index = tabs.findIndex(({ id }) => id === section);
    openSection(tabs[stepAround(index, step, tabs.length)]!.id);
  };

  const request = (): void => {
    const part = section === 'skins' ? undefined : currentPart();
    const offer = part?.offer;
    if (!part || !offer || tooDear(part)) return;
    refusal = '';
    const partId = part.id;
    events.emit(
      partRequested,
      offer.action === 'buy'
        ? { action: 'buy', partId, level: offer.level }
        : { action: 'fit', partId },
    );
  };
  const takeOff = (): void => {
    const part = section === 'skins' ? undefined : currentPart();
    if (part?.state !== 'fitted') return;
    refusal = '';
    events.emit(partRequested, { action: 'remove', partId: part.id });
  };
  remove.addEventListener('click', takeOff);
  act.addEventListener('click', request);
  leave.addEventListener('click', o.onLeave);

  // After a mouse click or tap no button keeps the focus, so Enter always means the action
  // shown; someone using Tab (clicks with detail 0) keeps theirs.
  element.addEventListener('click', (event) => {
    if (event.detail > 0) (document.activeElement as HTMLElement | null)?.blur();
  });

  const { keys } = cfg;
  const onKey = (event: KeyboardEvent): void => {
    if (element.hidden) return;
    const { code } = event;
    if (code === keys.enter) {
      if (element.contains(document.activeElement)) return; // the focused button's own click
      if (!event.repeat) request();
    } else if (code === keys.leave) o.onLeave();
    else if (keys.remove.includes(code)) takeOff();
    else if (keys.next.includes(code)) carousel.step(1);
    else if (keys.previous.includes(code)) carousel.step(-1);
    else if (keys.nextSection.includes(code)) stepSection(1);
    else if (keys.previousSection.includes(code)) stepSection(-1);
    else return;
    event.preventDefault();
  };
  window.addEventListener('keydown', onKey);
  element.addEventListener('wheel', (event) => carousel.wheel(event), { passive: false });

  // Dragging the empty part of the screen turns the view around the vehicle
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
  top.append(el('div', 'garage-screen__title', i18n.t('ui.garage.title')), money, leave);
  const bottom = el('div', 'garage-screen__bottom');
  bottom.append(info, carousel.element);
  if (!o.touch) bottom.append(el('div', 'garage-screen__help', i18n.t('ui.garage.help')));
  element.append(view, top, sections, bars.element, bottom);

  const offs = [
    events.on(garageChanged, (inside) => {
      element.hidden = !inside;
      // The mouse may be captured for looking around: free it so the shop can be clicked
      if (inside && document.pointerLockElement) document.exitPointerLock();
      if (inside) openSection(tabs[0]!.id);
    }),
    events.on(partsShopChanged, (next) => {
      shop = next;
      buildTabs([...next.categories, 'skins']);
      money.textContent =
        next.balance === undefined ? i18n.t('ui.garage.trial') : ariary(next.balance);
      // The skins don't depend on it: leave a swipe through them alone
      if (!element.hidden && section !== 'skins') showSection();
    }),
    events.on(partRefused, ({ reason }) => {
      refusal = i18n.t(`ui.garage.refused.${reason}`);
      showChosen();
    }),
    events.on(skinsOffered, (offer) => {
      skins = offer.skins;
      skin = offer.selected;
    }),
  ];

  return {
    element,
    dispose() {
      window.removeEventListener('keydown', onKey);
      carousel.dispose();
      for (const off of offs) off();
    },
  };
}
