// Server bootstrap: loads environment and config, discovers modules, starts them in dependency
// order, and stops them cleanly (reverse order, with a timeout) on SIGINT/SIGTERM.
import {
  createConfigReader,
  createEventBus,
  createLogger,
  createRng,
  orderModules,
  serverCoreConfig,
  type ConfigReader,
  type Logger,
} from '@taxibe/shared';
import { loadConfig } from '@taxibe/shared/node';
import { discoverServerModules } from './discover.ts';
import { loadEnv, type ServerEnv } from './env.ts';
import type { ServerContext, ServerModule } from './server-module.ts';
import { createRoomRegistry, type RoomRegistry } from './rooms.ts';

const MS_PER_SECOND = 1000;
const SHUTDOWN_SIGNALS = ['SIGINT', 'SIGTERM'] as const;

export interface StartServerOptions {
  /** Modules to run instead of the discovered ones (sandboxes and tests). */
  modules?: readonly ServerModule[];
  env?: ServerEnv;
  config?: ConfigReader;
  /** Stop on SIGINT/SIGTERM (default true). Off in tests. */
  handleSignals?: boolean;
  logger?: Logger;
}

export interface RunningServer {
  readonly modules: readonly ServerModule[];
  readonly config: ConfigReader;
  readonly rooms: RoomRegistry;
  stop(): Promise<void>;
}

export async function startServer(options: StartServerOptions = {}): Promise<RunningServer> {
  const env = options.env ?? loadEnv();
  const logger = options.logger ?? createLogger({ scope: 'server', level: env.LOG_LEVEL });
  const config = options.config ?? createConfigReader(await loadConfig());
  const events = createEventBus({
    onListenerError: (error, name) => logger.error(`Listener failed for "${name}"`, error),
  });
  const rooms = createRoomRegistry();
  const modules = orderModules(options.modules ?? (await discoverServerModules()));

  for (const module of modules) {
    const context: ServerContext = {
      config,
      env,
      events,
      rooms,
      logger: logger.child(module.id),
      rng: createRng(module.id),
    };
    await module.init?.(context);
  }
  for (const module of modules) await module.start?.();
  logger.info(
    `Started ${modules.length} module(s): ${modules.map((m) => m.id).join(', ') || 'none'}`,
  );

  let stopping: Promise<void> | undefined;
  const stop = (): Promise<void> => {
    stopping ??= (async () => {
      const timeoutMs = config.get(serverCoreConfig).shutdownTimeoutSeconds * MS_PER_SECOND;
      let timer: NodeJS.Timeout | undefined;
      const stopAll = (async () => {
        for (const module of [...modules].reverse()) {
          try {
            await module.stop?.();
          } catch (error) {
            logger.error(`Module "${module.id}" failed to stop`, error);
          }
        }
      })();
      const timeout = new Promise<'timeout'>((resolve) => {
        timer = setTimeout(() => resolve('timeout'), timeoutMs);
      });
      const result = await Promise.race([stopAll.then(() => 'done' as const), timeout]);
      clearTimeout(timer);
      if (result === 'timeout') logger.warn(`Modules didn't stop within ${timeoutMs} ms`);
      for (const signal of SHUTDOWN_SIGNALS) process.off(signal, onSignal);
      logger.info('Stopped');
    })();
    return stopping;
  };
  const onSignal = (signal: NodeJS.Signals): void => {
    logger.info(`Received ${signal}, stopping`);
    void stop();
  };
  if (options.handleSignals !== false) {
    for (const signal of SHUTDOWN_SIGNALS) process.on(signal, onSignal);
  }

  return { modules, config, rooms, stop };
}
