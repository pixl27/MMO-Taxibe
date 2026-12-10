// Public interface of Core's shared part (M2). Other modules import from '@taxibe/shared'.
export {
  CONFIG_SIDES,
  ConfigError,
  configId,
  configKey,
  createConfigReader,
  type ConfigKey,
  type ConfigReader,
  type ConfigSide,
} from './config-reader.ts';
export {
  i18nConfig,
  loopConfig,
  serverCoreConfig,
  type I18nConfig,
  type LoopConfig,
  type ServerCoreConfig,
} from './config.ts';
export {
  createEventBus,
  defineEvent,
  type EventBus,
  type EventBusOptions,
  type EventType,
  type Listener,
} from './events.ts';
export {
  buildCatalogs,
  createTranslator,
  flattenMessages,
  placeholdersOf,
  validateTranslations,
  type Catalog,
  type TranslationFile,
  type TranslationParams,
  type Translator,
  type TranslatorOptions,
} from './i18n.ts';
export {
  LOG_LEVELS,
  consoleSink,
  createLogger,
  type LogLevel,
  type LogSink,
  type Logger,
  type LoggerOptions,
} from './logger.ts';
export { ModuleOrderError, orderModules, type ModuleDefinition } from './modules.ts';
export { createRng, hashSeed, type Rng } from './random.ts';
export { MS_PER_SECOND } from './units.ts';
