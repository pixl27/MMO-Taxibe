// What a server feature module looks like. Each module puts a `module.ts` in its folder
// (server/src/<module>/module.ts) with `export default defineServerModule({...})`;
// the bootstrap discovers it automatically (no central list).
import type { ConfigReader, EventBus, Logger, ModuleDefinition, Rng } from '@taxibe/shared';
import type { ServerEnv } from './env.ts';
import type { RoomRegistry } from './rooms.ts';

export interface ServerContext {
  /** All config, client and server sides. */
  readonly config: ConfigReader;
  readonly env: ServerEnv;
  readonly events: EventBus;
  readonly rooms: RoomRegistry;
  /** Logger scoped to the module. */
  readonly logger: Logger;
  /** Seeded random numbers for this module (seed: module id). Never use Math.random(). */
  readonly rng: Rng;
}

export interface ServerModule extends ModuleDefinition {
  /** Called once, in dependency order. Register rooms, subscribe to events, load data. */
  init?(context: ServerContext): void | Promise<void>;
  /** Called after every module is initialized, in dependency order. Open ports, start timers. */
  start?(): void | Promise<void>;
  /** Called on shutdown, in reverse dependency order. Close connections, flush data. */
  stop?(): void | Promise<void>;
}

export function defineServerModule(module: ServerModule): ServerModule {
  return module;
}
