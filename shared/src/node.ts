// Entry point "@taxibe/shared/node": file loading for the server and tools (uses Node APIs,
// never imported by the game client).
export {
  ConfigValidationError,
  discoverConfigSchemas,
  loadConfig,
  readConfigFiles,
  validateConfig,
  type ConfigFile,
} from './core/node/config-files.ts';
export { sharedPaths } from './core/node/paths.ts';
export { readTranslationFiles } from './core/node/translation-files.ts';
export { validateSharedData, type DataValidationReport } from './core/node/validate-data.ts';
