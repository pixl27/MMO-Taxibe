import { describe, expect, it } from 'vitest';

describe('@taxibe/server package', () => {
  it('can import the shared package', async () => {
    const shared = await import('@taxibe/shared');
    expect(shared).toBeTypeOf('object');
  });
});
