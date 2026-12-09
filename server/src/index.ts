// Server entry point. Node 24 runs this TypeScript file directly (type stripping), no build step.
// Core (M2) replaces this with the server bootstrap: process startup, module startup, room registry.
import '@taxibe/shared';

console.info('MMO Taxi-be server: no modules yet. Core (M2) adds the bootstrap.');
