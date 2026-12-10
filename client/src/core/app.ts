// Client app shell: discovers feature modules, starts them in dependency order with their
// context, and runs the game loop that calls their update hooks.
import {
  createEventBus,
  createLogger,
  createRng,
  loopConfig,
  orderModules,
  type ConfigReader,
  type LogLevel,
  type Translator,
} from '@taxibe/shared';
import { createAssetLoader, type AssetLoader } from './assets.ts';
import { bundledConfig, bundledTranslator } from './bundled-data.ts';
import { createFixedStepLoop, runLoop } from './loop.ts';
import type { ClientContext, ClientModule } from './client-module.ts';

/**
 * Every client/src/<module>/module.ts, found at build time and loaded when the client starts.
 * Not loaded eagerly: modules import Core's index.ts, which imports this file, so loading them
 * here at import time would be a circular import (it breaks under the test runner).
 */
const discovered = import.meta.glob<ClientModule>('../*/module.ts', { import: 'default' });

async function loadDiscoveredModules(): Promise<ClientModule[]> {
  return Promise.all(Object.values(discovered).map((load) => load()));
}

export interface StartClientOptions {
  root: HTMLElement;
  /** Modules to run instead of the discovered ones (sandboxes and tests). */
  modules?: readonly ClientModule[];
  config?: ConfigReader;
  logLevel?: LogLevel;
  /** Start the game loop (default true). */
  runLoop?: boolean;
}

export interface RunningClient {
  readonly modules: readonly ClientModule[];
  readonly config: ConfigReader;
  readonly i18n: Translator;
  readonly assets: AssetLoader;
  stop(): void;
}

export async function startClient(options: StartClientOptions): Promise<RunningClient> {
  const logLevel = options.logLevel ?? (import.meta.env.DEV ? 'debug' : 'warn');
  const logger = createLogger({ scope: 'client', level: logLevel });
  const config = options.config ?? bundledConfig();
  const i18n = bundledTranslator(config, (key, language) =>
    logger.warn(`Missing translation "${key}" (${language})`),
  );
  const events = createEventBus({
    onListenerError: (error, name) => logger.error(`Listener failed for "${name}"`, error),
  });
  const assets = createAssetLoader();
  const modules = orderModules(options.modules ?? (await loadDiscoveredModules()));
  document.documentElement.lang = i18n.language;

  for (const module of modules) {
    const context: ClientContext = {
      config,
      i18n,
      events,
      assets,
      root: options.root,
      logger: logger.child(module.id),
      rng: createRng(module.id),
    };
    await module.init?.(context);
  }
  logger.info(
    `Started ${modules.length} module(s): ${modules.map((m) => m.id).join(', ') || 'none'}`,
  );

  const { fixedStepsPerSecond, maxFrameSeconds } = config.get(loopConfig);
  const loop = createFixedStepLoop({
    stepSeconds: 1 / fixedStepsPerSecond,
    maxFrameSeconds,
    onStep: (dt) => {
      for (const module of modules) module.fixedUpdate?.(dt);
    },
    onFrame: (dt, alpha) => {
      for (const module of modules) module.frame?.(dt, alpha);
    },
  });
  const stopLoop = options.runLoop === false ? () => {} : runLoop(loop);

  return {
    modules,
    config,
    i18n,
    assets,
    stop() {
      stopLoop();
      for (const module of [...modules].reverse()) module.dispose?.();
    },
  };
}
