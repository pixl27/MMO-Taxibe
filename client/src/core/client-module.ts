// What a client feature module looks like. Each module puts a `module.ts` in its folder
// (client/src/<module>/module.ts) with `export default defineClientModule({...})`;
// the app shell discovers it automatically (no central list).
import type {
  ConfigReader,
  EventBus,
  Logger,
  ModuleDefinition,
  Rng,
  Translator,
} from '@taxibe/shared';
import type { AssetLoader } from './assets.ts';

export interface ClientContext {
  readonly config: ConfigReader;
  readonly i18n: Translator;
  readonly events: EventBus;
  readonly assets: AssetLoader;
  /** Logger scoped to the module. */
  readonly logger: Logger;
  /** Seeded random numbers for this module (seed: module id). Never use Math.random(). */
  readonly rng: Rng;
  /** The page element the game renders into. */
  readonly root: HTMLElement;
}

export interface ClientModule extends ModuleDefinition {
  /** Called once, in dependency order, before the loop starts. */
  init?(context: ClientContext): void | Promise<void>;
  /** Fixed-timestep simulation step (driving, passengers...). */
  fixedUpdate?(stepSeconds: number): void;
  /**
   * Once per rendered frame. `alpha` (0 to 1) is how far the time is between the last and the
   * next fixed step, for smooth interpolation.
   */
  frame?(frameSeconds: number, alpha: number): void;
  /** Called in reverse dependency order when the client stops. */
  dispose?(): void;
}

export function defineClientModule(module: ClientModule): ClientModule {
  return module;
}
