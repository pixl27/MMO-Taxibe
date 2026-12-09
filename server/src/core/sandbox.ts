// Core sandbox (server): starts the bootstrap with two test modules, one depending on the other,
// shows the start order, an event between them, config access and a room registration, then
// stops. Run with `pnpm --filter @taxibe/server sandbox:core`. Developer output only.
import { defineEvent, serverCoreConfig } from '@taxibe/shared';
import { defineServerModule, startServer } from './index.ts';

const greeting = defineEvent<{ from: string }>('sandbox.greeting');

const first = defineServerModule({
  id: 'sandbox-first',
  init(ctx) {
    ctx.logger.info('init (no dependencies, so it starts first)');
    ctx.events.on(greeting, ({ from }) => ctx.logger.info(`received a greeting from ${from}`));
    ctx.rooms.register('sandbox-room', { description: 'test room definition' });
  },
  stop() {
    console.info('[sandbox] sandbox-first stopped (last, reverse order)');
  },
});

const second = defineServerModule({
  id: 'sandbox-second',
  dependsOn: ['sandbox-first'],
  init(ctx) {
    ctx.logger.info('init (depends on sandbox-first)');
    const { shutdownTimeoutSeconds } = ctx.config.get(serverCoreConfig);
    ctx.logger.info(`config server/core.shutdownTimeoutSeconds = ${shutdownTimeoutSeconds}`);
    ctx.logger.info(
      `seeded random numbers: ${[1, 2, 3].map(() => ctx.rng.int(1, 100)).join(', ')}`,
    );
    ctx.events.emit(greeting, { from: 'sandbox-second' });
  },
  stop() {
    console.info('[sandbox] sandbox-second stopped (first, reverse order)');
  },
});

const server = await startServer({ modules: [second, first], handleSignals: false });
console.info(`[sandbox] start order: ${server.modules.map((m) => m.id).join(' → ')}`);
console.info(`[sandbox] registered rooms: ${server.rooms.names().join(', ')}`);
await server.stop();
