// Public interface of Core's server part (M2). Feature modules import from here:
//   import { defineServerModule } from '../core/index.ts';
export { startServer, type RunningServer, type StartServerOptions } from './bootstrap.ts';
export { discoverServerModules } from './discover.ts';
export { envSchema, loadEnv, type ServerEnv } from './env.ts';
export { defineServerModule, type ServerContext, type ServerModule } from './server-module.ts';
export { createRoomRegistry, type RoomRegistry } from './rooms.ts';
