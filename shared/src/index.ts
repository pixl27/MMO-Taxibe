// Public entry point of @taxibe/shared (safe for the game client: no Zod, no Node APIs).
// Other entry points: '@taxibe/shared/schema' (Zod helpers) and '@taxibe/shared/node'
// (file loading for the server and tools).
//
// Each feature module adds its shared code under shared/src/<module>/ with its own index.ts,
// re-exported here (CLAUDE.md rule 8).
export * from './core/index.ts';
export * from './lines/index.ts';
export * from './vehicles/index.ts';
export * from './render/index.ts';
export * from './ui/index.ts';
export * from './audio/index.ts';
export * from './city/index.ts';
export * from './passengers/index.ts';
export * from './livery/index.ts';
export * from './networking/index.ts';
export * from './economy/index.ts';
export * from './crew/index.ts';
export * from './receveur/index.ts';
export * from './coops/index.ts';
export * from './upkeep/index.ts';
export * from './skills/index.ts';
export * from './traffic/index.ts';
