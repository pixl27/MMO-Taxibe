import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createConfigReader, createLogger, serverCoreConfig } from '@taxibe/shared';
import { describe, expect, it } from 'vitest';
import { startServer } from './bootstrap.ts';
import { discoverServerModules } from './discover.ts';
import { defineServerModule } from './server-module.ts';

const quietLogger = createLogger({ scope: 'test', level: 'error', sink: () => {} });
const config = (shutdownTimeoutSeconds: number) =>
  createConfigReader(new Map([['server/core', { shutdownTimeoutSeconds }]]));
const env = { LOG_LEVEL: 'error' as const };

describe('startServer', () => {
  it('inits and starts in dependency order, stops in reverse', async () => {
    const calls: string[] = [];
    const make = (id: string, dependsOn: string[] = []) =>
      defineServerModule({
        id,
        dependsOn,
        init: () => void calls.push(`init ${id}`),
        start: () => void calls.push(`start ${id}`),
        stop: () => void calls.push(`stop ${id}`),
      });
    const server = await startServer({
      modules: [make('b', ['a']), make('a')],
      env,
      config: config(5),
      logger: quietLogger,
      handleSignals: false,
    });
    await server.stop();
    expect(calls).toEqual(['init a', 'init b', 'start a', 'start b', 'stop b', 'stop a']);
  });

  it('gives modules config, rooms and events', async () => {
    let seen: number | undefined;
    const server = await startServer({
      modules: [
        defineServerModule({
          id: 'm',
          init(ctx) {
            seen = ctx.config.get(serverCoreConfig).shutdownTimeoutSeconds;
            ctx.rooms.register('room', {});
          },
        }),
      ],
      env,
      config: config(7),
      logger: quietLogger,
      handleSignals: false,
    });
    expect(seen).toBe(7);
    expect(server.rooms.names()).toEqual(['room']);
    await server.stop();
  });

  it("doesn't hang when a module never stops", async () => {
    const server = await startServer({
      modules: [defineServerModule({ id: 'stuck', stop: () => new Promise(() => {}) })],
      env,
      config: config(1),
      logger: quietLogger,
      handleSignals: false,
    });
    const started = Date.now();
    await server.stop();
    expect(Date.now() - started).toBeLessThan(3000);
  });

  it('keeps stopping other modules when one fails', async () => {
    const stopped: string[] = [];
    const server = await startServer({
      modules: [
        defineServerModule({ id: 'a', stop: () => void stopped.push('a') }),
        defineServerModule({
          id: 'b',
          dependsOn: ['a'],
          stop: () => {
            throw new Error('fail');
          },
        }),
      ],
      env,
      config: config(5),
      logger: quietLogger,
      handleSignals: false,
    });
    await server.stop();
    expect(stopped).toEqual(['a']);
  });
});

describe('discoverServerModules', () => {
  it('finds module.ts files in module folders', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'taxibe-modules-'));
    await mkdir(path.join(dir, 'police'));
    await mkdir(path.join(dir, 'no-module'));
    await writeFile(path.join(dir, 'police', 'module.ts'), "export default { id: 'police' };\n");
    const modules = await discoverServerModules(dir);
    expect(modules.map((m) => m.id)).toEqual(['police']);
  });

  it('finds the real server modules', async () => {
    expect((await discoverServerModules()).map((m) => m.id)).toContain('networking');
  });
});
