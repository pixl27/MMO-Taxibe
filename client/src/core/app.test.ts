import { loopConfig } from '@taxibe/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startClient } from './app.ts';
import { bundledConfig, bundledTranslator } from './bundled-data.ts';
import { defineClientModule, type ClientContext } from './client-module.ts';

// The app shell only touches document.documentElement.lang; a stub is enough in Node.
vi.stubGlobal('document', { documentElement: { lang: '' } });
afterEach(() => vi.clearAllMocks());

describe('bundled data', () => {
  it('includes the client config and translations', () => {
    const config = bundledConfig();
    expect(config.get(loopConfig).fixedStepsPerSecond).toBeGreaterThan(0);
    const i18n = bundledTranslator(config);
    expect(i18n.t('core.loading')).not.toBe('core.loading');
  });
});

describe('startClient', () => {
  it('initializes modules in dependency order with their own context, and disposes in reverse', async () => {
    const calls: string[] = [];
    const contexts: ClientContext[] = [];
    const make = (id: string, dependsOn: string[] = []) =>
      defineClientModule({
        id,
        dependsOn,
        init(ctx) {
          calls.push(`init ${id}`);
          contexts.push(ctx);
        },
        dispose() {
          calls.push(`dispose ${id}`);
        },
      });
    const client = await startClient({
      root: {} as HTMLElement,
      modules: [make('b', ['a']), make('a')],
      runLoop: false,
      logLevel: 'error',
    });
    client.stop();
    expect(calls).toEqual(['init a', 'init b', 'dispose b', 'dispose a']);
    expect(contexts[0]?.rng.next()).not.toBe(contexts[1]?.rng.next());
    expect(document.documentElement.lang).toBe(client.i18n.language);
  });
});
