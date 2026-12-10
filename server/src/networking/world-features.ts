// World features: how other server modules add their own synced state and per-step logic to the
// world room without editing Networking. A module (with dependsOn: ['networking']) emits
// `worldFeatureRegistered` in its init(); every world room then:
//   - adds the feature's state fields to its state (synced to clients),
//   - calls create() once per room, then step() after the players moved each server step,
//     playerLeft() when a player leaves for good, and dispose() when the room closes.
import { defineEvent, type Logger, type PlayerState, type Rng } from '@taxibe/shared';

export interface WorldFeatureContext {
  /** The room's id (each copy of the world room has its own). */
  readonly roomId: string;
  /** The room state; the feature reads and writes only the fields it declared. */
  readonly state: Record<string, unknown>;
  /** Players in the room, by session id (positions in game meters). */
  readonly players: ReadonlyMap<string, PlayerState>;
  /** Seeded random numbers for this feature in this room. */
  readonly rng: Rng;
  readonly logger: Logger;
}

export interface WorldFeatureInstance {
  /** After the players moved, every server step. */
  step?(dtSeconds: number): void;
  /** A player left for good (not just dropped). */
  playerLeft?(sessionId: string): void;
  dispose?(): void;
}

export interface WorldFeature {
  readonly id: string;
  /** Extra state fields, as Colyseus schema field builders, e.g. { passengers: t.map(...) }. */
  readonly stateFields?: Readonly<Record<string, unknown>>;
  create(context: WorldFeatureContext): WorldFeatureInstance;
}

/** Emitted by a module in init() to add a feature to every world room. */
export const worldFeatureRegistered = defineEvent<WorldFeature>(
  'networking.worldFeatureRegistered',
);
