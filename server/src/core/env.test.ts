import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.ts';

describe('loadEnv', () => {
  it('applies defaults and treats empty values as unset', () => {
    const env = loadEnv({ SERVER_PORT: '' }, undefined);
    expect(env.LOG_LEVEL).toBe('info');
    expect(env.SERVER_PORT).toBeUndefined();
  });

  it('parses valid values', () => {
    expect(loadEnv({ LOG_LEVEL: 'debug', SERVER_PORT: '2567' }, undefined)).toEqual({
      LOG_LEVEL: 'debug',
      SERVER_PORT: 2567,
    });
  });

  it('rejects invalid values with a readable error', () => {
    expect(() => loadEnv({ LOG_LEVEL: 'loud' }, undefined)).toThrow(
      /Environment variables is invalid/,
    );
    expect(() => loadEnv({ SERVER_PORT: '99999' }, undefined)).toThrow();
  });
});
