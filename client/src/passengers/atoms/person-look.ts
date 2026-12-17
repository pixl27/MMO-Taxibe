// Atom: how a passenger looks: skin, shirt and trousers colors, a height factor and where their
// idle sway starts, picked from their id (rule 12: the same person always looks the same, for
// every player). Pure.
import { createRng, type PassengersConfig } from '@taxibe/shared';

export interface PersonLook {
  readonly skin: string;
  readonly shirt: string;
  readonly pants: string;
  /** Height factor (heightVariation). */
  readonly scale: number;
  /** Start of the idle sway. Unit: radians. */
  readonly phase: number;
}

const TURN = Math.PI * 2;

export function personLook(id: string, people: PassengersConfig['people']): PersonLook {
  const rng = createRng(`look:${id}`);
  const [low, high] = people.heightVariation;
  return {
    skin: rng.pick(people.skinColors),
    shirt: rng.pick(people.shirtColors),
    pants: rng.pick(people.pantsColors),
    scale: low + rng.next() * (high - low),
    phase: rng.next() * TURN,
  };
}
