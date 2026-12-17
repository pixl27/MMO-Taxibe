// Organism: the Training Center, opened with K or its button top left, over the game. Tabs per
// role (driver, receveur, cooperative) with the skill tree, drawn bottom to top (each path a
// column, first skill at the bottom), and the chosen skill's card beside it, and the active loadout with the
// capped totals. It only shows what the skills module sends (skillsChanged) and asks it to
// train, equip or unequip. shortcut: "+1 level" is a free test button until paid training,
// challenges and XP exist (design notes 1.22).
import {
  SKILL_MAX_LEVEL,
  SKILL_ROLES,
  skillEquipRequested,
  skillsChanged,
  skillsViewRequested,
  skillTrainRequested,
  type EventBus,
  type SkillCard,
  type SkillRole,
  type SkillsView,
  type Translator,
  type UiConfig,
} from '@taxibe/shared';
import { el } from '../atoms/element.ts';
import { skillTreeLayout, type TreeLayout, type TreeNode } from '../atoms/skill-tree-layout.ts';

export interface TrainingCenter {
  readonly element: HTMLElement;
  /** Opens and closes it; the HUD puts it top left. */
  readonly button: HTMLElement;
  dispose(): void;
}

type Tab = SkillRole | 'loadout';
const TABS: readonly Tab[] = [...SKILL_ROLES, 'loadout'];

export function createTrainingCenter(
  events: EventBus,
  i18n: Translator,
  cfg: UiConfig['training'],
  touch: boolean,
): TrainingCenter {
  const t = i18n.t.bind(i18n);
  const name = (id: string): string => t(`skills.list.${id}.name`);

  const button = el('button', 'training__open');
  button.type = 'button';
  if (!touch) button.append(el('kbd', 'training__key', t('ui.training.key')));
  button.append(el('span', '', t('ui.training.open')));

  const element = el('div', 'training');
  element.hidden = true;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', t('ui.training.title'));
  const close = el('button', 'training__close', '✕');
  close.type = 'button';
  close.setAttribute('aria-label', t('ui.training.close'));
  const head = el('div', 'training__head');
  head.append(el('div', 'training__title', t('ui.training.title')), close);
  const tabs = el('div', 'training__tabs');
  const body = el('div', 'training__body');
  element.append(head, el('div', 'training__note', t('ui.training.testNote')), tabs, body);

  let tab: Tab = 'driver';
  let view: SkillsView | undefined;

  const action = (text: string, onClick: () => void, enabled: boolean): HTMLButtonElement => {
    const b = el('button', 'training__button', text);
    b.type = 'button';
    b.disabled = !enabled;
    b.addEventListener('click', () => {
      b.blur(); // or the handbrake (space) would press it again
      onClick();
    });
    return b;
  };

  const effectsAt = (skill: SkillCard, level: number): string =>
    skill.effects
      .map((e) => t(`skills.stats.${e.stat}`, { value: e.perLevel[level - 1]! }))
      .join(' · ');

  const card = (skill: SkillCard, v: SkillsView): HTMLElement => {
    const box = el('div', `training__card${skill.equipped ? ' is-equipped' : ''}`);
    const top = el('div', 'training__card-top');
    top.append(el('span', 'training__name', name(skill.id)));
    const pips = el('span', 'training__pips');
    for (let i = 1; i <= SKILL_MAX_LEVEL; i++) {
      pips.append(el('span', `training__pip${i <= skill.level ? ' is-on' : ''}`));
    }
    top.append(pips);
    box.append(
      top,
      el(
        'div',
        'training__meta',
        `${t(`skills.tiers.${skill.tier}`)} · ${
          skill.level > 0 ? t(`skills.levels.${skill.level}`) : t('ui.training.untrained')
        }`,
      ),
      el('div', 'training__effect', t(`skills.list.${skill.id}.effect`)),
    );
    const levels = el('ol', 'training__levels');
    for (let i = 1; i <= SKILL_MAX_LEVEL; i++) {
      const row = el('li', i === skill.level ? 'is-current' : '', effectsAt(skill, i));
      levels.append(row);
    }
    box.append(
      levels,
      el(
        'div',
        'training__line',
        t('ui.training.price', { amount: skill.price.toLocaleString('fr-FR') }),
      ),
      el(
        'div',
        'training__line',
        t('ui.training.challenge', { text: t(`skills.list.${skill.id}.challenge`) }),
      ),
    );
    if (skill.prerequisites.length > 0) {
      box.append(
        el(
          'div',
          `training__line${skill.missing.length > 0 ? ' is-missing' : ''}`,
          t('ui.training.needs', { skills: skill.prerequisites.map(name).join(', ') }),
        ),
      );
    }
    const full = v.equipped[skill.role].length >= v.slots[skill.role];
    const buttons = el('div', 'training__buttons');
    buttons.append(
      action(
        t('ui.training.train'),
        () => events.emit(skillTrainRequested, { skillId: skill.id }),
        skill.missing.length === 0 && skill.level < SKILL_MAX_LEVEL,
      ),
      skill.equipped
        ? action(
            t('ui.training.unequip'),
            () => events.emit(skillEquipRequested, { skillId: skill.id, equip: false }),
            true,
          )
        : action(
            t('ui.training.equip'),
            () => events.emit(skillEquipRequested, { skillId: skill.id, equip: true }),
            skill.level > 0 && !full,
          ),
    );
    box.append(buttons);
    return box;
  };

  /** Skill shown in the details beside the tree, per role tab. */
  const selected = new Map<SkillRole, string>();

  const node = (skill: SkillCard, v: SkillsView, at: TreeNode, chosen: boolean): HTMLElement => {
    const state =
      skill.missing.length > 0 ? 'locked' : skill.level === 0 ? 'open' : `level-${skill.level}`;
    const b = el(
      'button',
      `training__node is-${state}${skill.equipped ? ' is-equipped' : ''}${chosen ? ' is-chosen' : ''}${
        at.linked ? ' is-linked' : ''
      }`,
    );
    b.type = 'button';
    b.style.gridColumn = String(at.column + 1);
    b.style.gridRow = String(treeRows(v, skill.role) - at.row);
    const pips = el('span', 'training__pips');
    for (let i = 1; i <= SKILL_MAX_LEVEL; i++) {
      pips.append(el('span', `training__pip${i <= skill.level ? ' is-on' : ''}`));
    }
    b.append(el('span', 'training__node-name', name(skill.id)), pips);
    b.addEventListener('click', () => {
      b.blur();
      selected.set(skill.role, skill.id);
      render();
    });
    return b;
  };

  const layouts = new Map<SkillRole, TreeLayout>();
  const layoutOf = (v: SkillsView, role: SkillRole): TreeLayout => {
    let layout = layouts.get(role);
    if (!layout)
      layouts.set(role, (layout = skillTreeLayout(v.skills.filter((s) => s.role === role))));
    return layout;
  };
  const treeRows = (v: SkillsView, role: SkillRole): number => layoutOf(v, role).rows;

  /** The tree, bottom to top, and the chosen skill's details beside it. */
  const roleTab = (role: SkillRole, v: SkillsView): HTMLElement[] => {
    const skills = new Map(v.skills.filter((s) => s.role === role).map((s) => [s.id, s]));
    const layout = layoutOf(v, role);
    const chosen = skills.get(selected.get(role) ?? '') ?? skills.get(layout.nodes[0]?.id ?? '');
    const tree = el('div', 'training__tree');
    tree.style.setProperty('--columns', String(layout.columns.length));
    tree.style.setProperty('--rows', String(layout.rows));
    for (const at of layout.nodes) {
      const skill = skills.get(at.id);
      if (skill) tree.append(node(skill, v, at, skill === chosen));
    }
    layout.columns.forEach((column, i) => {
      const label = el(
        'span',
        `training__column${column.path ? '' : ' is-loose'}`,
        t(`skills.families.${column.family}`),
      );
      label.style.gridColumn = String(i + 1);
      label.style.gridRow = String(layout.rows + 1);
      tree.append(label);
    });
    const scroller = el('div', 'training__tree-scroll');
    scroller.append(tree);
    const page = el('div', 'training__role');
    page.append(scroller);
    if (chosen) page.append(card(chosen, v));
    return [
      el(
        'div',
        'training__slots',
        t('ui.training.slots', { used: v.equipped[role].length, slots: v.slots[role] }),
      ),
      page,
    ];
  };

  const loadoutTab = (v: SkillsView): HTMLElement[] => {
    const out: HTMLElement[] = [];
    for (const role of SKILL_ROLES) {
      out.push(
        el(
          'div',
          'training__family',
          `${t(`skills.roles.${role}`)} · ${t('ui.training.slots', {
            used: v.equipped[role].length,
            slots: v.slots[role],
          })}`,
        ),
      );
      const list = el('div', 'training__loadout');
      for (const id of v.equipped[role]) {
        const row = el('div', 'training__row');
        row.append(
          el('span', 'training__name', name(id)),
          action(
            t('ui.training.unequip'),
            () => events.emit(skillEquipRequested, { skillId: id, equip: false }),
            true,
          ),
        );
        list.append(row);
      }
      if (v.equipped[role].length === 0)
        list.append(el('div', 'training__line', t('ui.training.empty')));
      out.push(list);
    }
    out.push(el('div', 'training__family', t('ui.training.totals')));
    const totals = el('ul', 'training__totals');
    for (const total of v.totals) {
      const text = t(`skills.stats.${total.stat}`, { value: total.value });
      totals.append(
        el(
          'li',
          total.capped ? 'is-capped' : '',
          total.capped ? `${text} ${t('ui.training.capped')}` : text,
        ),
      );
    }
    if (v.totals.length === 0) totals.append(el('li', '', t('ui.training.empty')));
    out.push(totals);
    return out;
  };

  const render = (): void => {
    if (element.hidden || !view) return;
    tabs.replaceChildren(
      ...TABS.map((id) => {
        const b = el(
          'button',
          `training__tab${id === tab ? ' is-active' : ''}`,
          id === 'loadout' ? t('ui.training.loadout') : t(`skills.roles.${id}`),
        );
        b.type = 'button';
        b.addEventListener('click', () => {
          b.blur();
          tab = id;
          body.scrollTop = 0;
          body.replaceChildren(); // the new tab opens at the bottom of its tree
          render();
        });
        return b;
      }),
    );
    const scroll = body.scrollTop;
    // The tree keeps its own scroll when a node is clicked (it is drawn again)
    const old = body.querySelector('.training__tree-scroll');
    const [left, top] = old ? [old.scrollLeft, old.scrollTop] : [0, Number.MAX_SAFE_INTEGER];
    body.replaceChildren(...(tab === 'loadout' ? loadoutTab(view) : roleTab(tab, view)));
    body.scrollTop = scroll;
    const tree = body.querySelector('.training__tree-scroll');
    // A tab opens at the bottom of its tree, where the paths start
    if (tree) [tree.scrollLeft, tree.scrollTop] = [left, top];
  };

  const show = (open: boolean): void => {
    element.hidden = !open;
    if (!open) return;
    document.exitPointerLock?.(); // the mouse is needed for the buttons
    events.emit(skillsViewRequested, undefined);
  };
  for (const [control, act] of [
    [button, () => show(element.hidden === true)],
    [close, () => show(false)],
  ] as const) {
    control.addEventListener('click', () => {
      control.blur();
      act();
    });
  }
  const onKey = (event: KeyboardEvent): void => {
    if (event.repeat || event.target instanceof HTMLInputElement) return;
    if (event.code === cfg.keys.toggle) show(element.hidden === true);
    else if (event.code === cfg.keys.close) show(false);
  };
  window.addEventListener('keydown', onKey);
  const off = events.on(skillsChanged, (next) => {
    view = next;
    render();
  });
  return {
    element,
    button,
    dispose() {
      window.removeEventListener('keydown', onKey);
      off();
    },
  };
}
