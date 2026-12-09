import { describe, expect, it } from 'vitest';

describe('@taxibe/client package', () => {
  it('can import the shared package', async () => {
    const shared = await import('@taxibe/shared');
    expect(shared).toBeTypeOf('object');
  });

  it('has a loadable entry point', async () => {
    const entry = await import('../src/main.ts');
    expect(entry).toBeTypeOf('object');
  });
});
