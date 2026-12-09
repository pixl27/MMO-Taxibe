import { describe, expect, it } from 'vitest';
import { parseModelList } from './model-list.ts';

const valid = {
  source: 'assets/models/a.glb',
  output: 'client/public/models/a.glb',
  maxTextureSize: 1024,
};

describe('parseModelList', () => {
  it('accepts a valid list', () => {
    expect(parseModelList({ models: [valid] })).toEqual([valid]);
  });

  it('rejects a missing list', () => {
    expect(() => parseModelList({})).toThrow('"models" must be an array');
  });

  it('rejects outputs outside client/public/', () => {
    expect(() => parseModelList({ models: [{ ...valid, output: '../elsewhere/a.glb' }] })).toThrow(
      '"output"',
    );
  });

  it('rejects texture sizes out of range', () => {
    expect(() => parseModelList({ models: [{ ...valid, maxTextureSize: 10_000 }] })).toThrow(
      '"maxTextureSize"',
    );
  });
});
