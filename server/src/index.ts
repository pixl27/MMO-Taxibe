// Server entry point. Node 24 runs this TypeScript file directly (type stripping), no build step.
// The bootstrap discovers every server/src/<module>/module.ts.
import { startServer } from './core/index.ts';

await startServer();
