// World features: how other server modules add their own synced state and per-step logic to the
// world room without editing Networking. A module (with dependsOn: ['networking']) emits
// `worldFeatureRegistered` in its init(); every world room then:
//   - adds the feature's state fields to its state (synced to clients),
//   - asks refusesJoin() before a player joins, and calls playerJoining() before the player is
//     placed (to set hasVehicle / ridesWith),
//   - calls create() once per room, then each server step adjustCommands() before the players
//     move (it may replace a player's input) and step() after they moved,
//     its message handlers for the feature's own client messages,
//     playerLeft() when a player leaves for good, and dispose() when the room closes.
import {
  defineEvent,
  type JoinOptions,
  type Logger,
  type MoveCommand,
  type PlayerState,
  type Rng,
} from '@taxibe/shared';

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
  /** Sends one of the feature's messages to one player. */
  send(sessionId: string, type: string, payload: unknown): void;
}

export interface WorldFeatureInstance {
  /** Before a player is placed: may set `player.hasVehicle` and `player.ridesWith`. */
  playerJoining?(sessionId: string, player: PlayerState, join: JoinOptions): void;
  /**
   * The feature's client messages, by type (prefixed with the module id, e.g. 'crew.takeSeat').
   * Payloads are raw client data: validate every one (rule 16).
   */
  readonly messages?: Readonly<Record<string, (sessionId: string, payload: unknown) => void>>;
  /**
   * Before the players move, every server step: may replace a player's input for this step (e.g.
   * Crews stopping the bus of a dropped driver). `commands` holds the input received, by session.
   */
  adjustCommands?(commands: Map<string, MoveCommand>): void;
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
  /** Refuses a join before it happens (true = refuse). Runs for every room's joins. */
  refusesJoin?(join: JoinOptions): boolean;
  create(context: WorldFeatureContext): WorldFeatureInstance;
}

/** Emitted by a module in init() to add a feature to every world room. */
export const worldFeatureRegistered = defineEvent<WorldFeature>(
  'networking.worldFeatureRegistered',
);
