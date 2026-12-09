import { describe, expect, it } from 'vitest';
import { ConfigError, configKey, createConfigReader } from './config-reader.ts';

interface TestConfig {
  speed: number;
  nested: { limit: number };
}
const testConfig = configKey<TestConfig>('server', 'test');
const absent = configKey<TestConfig>('client', 'absent');

describe('config reader', () => {
  const reader = createConfigReader(new Map([['server/test', { speed: 5, nested: { limit: 2 } }]]));

  it('returns values by key', () => {
    expect(reader.get(testConfig).speed).toBe(5);
    expect(reader.has(testConfig)).toBe(true);
    expect(reader.has(absent)).toBe(false);
  });

  it('throws a helpful error for missing domains', () => {
    expect(() => reader.get(absent)).toThrow(ConfigError);
    expect(() => reader.get(absent)).toThrow('shared/config/client/absent.json');
  });

  it('freezes values so modules cannot change settings at runtime', () => {
    const value = reader.get(testConfig);
    expect(Object.isFrozen(value)).toBe(true);
    expect(Object.isFrozen(value.nested)).toBe(true);
  });

  it("doesn't freeze the caller's original object", () => {
    const original = { speed: 1, nested: { limit: 1 } };
    createConfigReader(new Map([['server/test', original]]));
    expect(Object.isFrozen(original)).toBe(false);
  });
});
