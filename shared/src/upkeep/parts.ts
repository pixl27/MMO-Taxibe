// The rules of buying, upgrading and fitting parts (M10, design notes 1.8). Everything a car can
// get comes from its setup file, so a car with other parts or more levels needs no code. Pure:
// the server decides with them, the client shows the shop with them (and runs them alone
// offline, where parts are free).
import type { VehicleSpec } from '../vehicles/index.ts';
import type { CarSetup } from './data.schema.ts';
import { PART_CATEGORIES, specWithEffects, type PartCategory, type VehicleStats } from './stats.ts';

export type Part = CarSetup['parts'][number];

/** What a player has for one car. Fitted parts are always owned. */
export interface VehicleParts {
  /** Level owned, by part id (from 1). A part works at the highest level owned. */
  readonly owned: Readonly<Record<string, number>>;
  readonly fitted: readonly string[];
}

export const NO_PARTS: VehicleParts = { owned: {}, fitted: [] };

export const PART_ACTIONS = ['buy', 'fit', 'remove'] as const;
export type PartAction = (typeof PART_ACTIONS)[number];

export type PartRequest =
  /** `level`: the level shown to the player, so a late second click can't buy the next one. */
  | { readonly action: 'buy'; readonly partId: string; readonly level: number }
  | { readonly action: 'fit' | 'remove'; readonly partId: string };

export const PART_REFUSALS = [
  'unknown',
  'locked',
  'owned',
  'notOwned',
  'notFitted',
  'noMoney',
  'notAtGarage',
  'busy',
  'failed',
] as const;
export type PartRefusal = (typeof PART_REFUSALS)[number];

export type PartState = 'fitted' | 'owned' | 'available' | 'locked';

const find = (setup: CarSetup, id: string): Part | undefined =>
  setup.parts.find((part) => part.id === id);

const levelOf = (parts: VehicleParts, id: string): number => parts.owned[id] ?? 0;

const conflict = (a: Part, b: Part): boolean =>
  a.conflicts.includes(b.id) || b.conflicts.includes(a.id);

/** The parts `part` still needs, with the level needed: not fitted, or at too low a level. */
function missingFor(part: Part, parts: VehicleParts): [string, number][] {
  return Object.entries(part.requires).filter(
    ([id, level]) => !parts.fitted.includes(id) || levelOf(parts, id) < level,
  );
}

/** Takes off the parts whose requirements are no longer met (and so on down). */
function withoutOrphans(setup: CarSetup, parts: VehicleParts): VehicleParts {
  const fitted = parts.fitted.filter((id) => {
    const part = find(setup, id);
    return part !== undefined && missingFor(part, parts).length === 0;
  });
  if (fitted.length === parts.fitted.length) return parts;
  return withoutOrphans(setup, { ...parts, fitted });
}

/** With `part` fitted: what it conflicts with comes off. */
function withFitted(setup: CarSetup, parts: VehicleParts, part: Part): VehicleParts {
  if (parts.fitted.includes(part.id)) return parts;
  const kept = parts.fitted.filter((id) => {
    const other = find(setup, id);
    return other !== undefined && !conflict(part, other);
  });
  return withoutOrphans(setup, { ...parts, fitted: [...kept, part.id] });
}

const withRemoved = (setup: CarSetup, parts: VehicleParts, part: Part): VehicleParts =>
  withoutOrphans(setup, { ...parts, fitted: parts.fitted.filter((id) => id !== part.id) });

/** With the next level of `part` owned and fitted. */
const withNextLevel = (setup: CarSetup, parts: VehicleParts, part: Part): VehicleParts =>
  withFitted(
    setup,
    { ...parts, owned: { ...parts.owned, [part.id]: levelOf(parts, part.id) + 1 } },
    part,
  );

export function partState(part: Part, parts: VehicleParts): PartState {
  if (parts.fitted.includes(part.id)) return 'fitted';
  if (missingFor(part, parts).length > 0) return 'locked';
  return levelOf(parts, part.id) > 0 ? 'owned' : 'available';
}

/**
 * The player's parts after an action, or why it is refused. Levels are bought one after the
 * other; buying one also fits the part. Money and the place (the garage) are checked by the
 * server.
 */
export function applyPartRequest(
  setup: CarSetup,
  parts: VehicleParts,
  request: PartRequest,
): VehicleParts | PartRefusal {
  const part = find(setup, request.partId);
  if (!part) return 'unknown';
  const state = partState(part, parts);
  if (request.action === 'remove') {
    return state === 'fitted' ? withRemoved(setup, parts, part) : 'notFitted';
  }
  const level = levelOf(parts, part.id);
  if (request.action === 'fit' && level === 0) return 'notOwned';
  if (request.action === 'buy') {
    if (request.level > part.levels.length) return 'unknown';
    if (request.level <= level) return 'owned';
    if (request.level > level + 1) return 'locked';
  }
  if (state === 'locked') return 'locked';
  return request.action === 'buy'
    ? withNextLevel(setup, parts, part)
    : withFitted(setup, parts, part);
}

/** Price of a level (from 1). Unit: whole ariary. */
export function partPrice(setup: CarSetup, partId: string, level: number): number | undefined {
  return find(setup, partId)?.levels[level - 1]?.priceAriary;
}

/** The vehicle as it drives: the base vehicle and its fitted parts, each at its level. */
export function specWithParts(
  base: VehicleSpec,
  setup: CarSetup,
  parts: VehicleParts,
): VehicleSpec {
  // The setup's order, so the client and the server multiply in the same order
  return specWithEffects(
    base,
    setup.parts
      .filter((part) => parts.fitted.includes(part.id))
      .map((part) => part.levels[levelOf(parts, part.id) - 1]?.effects ?? {}),
  );
}

/** A part someone must fit first: its name, and the name of the level when above the first. */
export interface MissingPart {
  readonly nameKey: string;
  readonly tierKey: string | undefined;
}

/** One part as the shop shows it. */
export interface PartView {
  readonly id: string;
  readonly category: PartCategory;
  readonly nameKey: string;
  readonly textKey: string;
  readonly state: PartState;
  /** Level owned (0: none). */
  readonly level: number;
  /** Name of each level this part has on this car, lowest first. */
  readonly tierKeys: readonly string[];
  /** What the shop offers to do with it: fit it, or buy its next level. */
  readonly offer:
    | { readonly action: 'fit' }
    | { readonly action: 'buy'; readonly level: number; readonly priceAriary: number }
    | undefined;
  readonly missing: readonly MissingPart[];
  /** Names of the parts that come off with the offer. */
  readonly comesOff: readonly string[];
  /** Names of the other parts that come off when this one is removed. */
  readonly removedWith: readonly string[];
  /** The vehicle's numbers after the offer. */
  readonly after: VehicleStats | undefined;
}

export interface PartsShopView {
  /** The player's money. Undefined offline: parts are free to try. Unit: whole ariary. */
  readonly balance: number | undefined;
  readonly stats: VehicleStats;
  /** Sections this car has parts for, in display order. */
  readonly categories: readonly PartCategory[];
  readonly parts: readonly PartView[];
}

export function partsShopView(
  base: VehicleSpec,
  setup: CarSetup,
  parts: VehicleParts,
  balance: number | undefined,
  stats: (spec: VehicleSpec) => VehicleStats,
): PartsShopView {
  const nameOf = (id: string): string => find(setup, id)?.nameKey ?? id;
  const lost = (part: Part, next: VehicleParts): string[] =>
    parts.fitted.filter((id) => id !== part.id && !next.fitted.includes(id)).map(nameOf);

  const view = (part: Part): PartView => {
    const state = partState(part, parts);
    const level = levelOf(parts, part.id);
    const next = part.levels[level];
    let offer: PartView['offer'];
    let result: VehicleParts | undefined;
    if (state === 'owned') {
      offer = { action: 'fit' };
      result = withFitted(setup, parts, part);
    } else if (state !== 'locked' && next) {
      offer = { action: 'buy', level: level + 1, priceAriary: next.priceAriary };
      result = withNextLevel(setup, parts, part);
    }
    return {
      id: part.id,
      category: part.category,
      nameKey: part.nameKey,
      textKey: part.textKey,
      state,
      level,
      tierKeys: setup.tiers.slice(0, part.levels.length),
      offer,
      missing:
        state === 'locked'
          ? missingFor(part, parts).map(([id, needed]) => ({
              nameKey: nameOf(id),
              tierKey: needed > 1 ? setup.tiers[needed - 1] : undefined,
            }))
          : [],
      comesOff: result ? lost(part, result) : [],
      removedWith: state === 'fitted' ? lost(part, withRemoved(setup, parts, part)) : [],
      after: result && stats(specWithParts(base, setup, result)),
    };
  };

  return {
    balance,
    stats: stats(specWithParts(base, setup, parts)),
    categories: PART_CATEGORIES.filter((id) => setup.parts.some((part) => part.category === id)),
    parts: setup.parts.map(view),
  };
}
