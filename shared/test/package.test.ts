import { describe, expect, it } from 'vitest';

describe('@taxibe/shared package', () => {
  it('can be imported by name, as client and server import it', async () => {
    const entry = await import('@taxibe/shared');
    expect(entry).toBeTypeOf('object');
  });
});
