import { describe, expect, it } from 'vitest';
import { nameTagSize } from './name-tag.ts';

describe('name tag', () => {
  it('fits the text with padding on every side', () => {
    expect(nameTagSize(100.2, { fontPx: 40, paddingPx: 12 })).toEqual({ width: 125, height: 64 });
  });

  it('keeps the same height for short and long names', () => {
    const cfg = { fontPx: 40, paddingPx: 12 };
    expect(nameTagSize(20, cfg).height).toBe(nameTagSize(300, cfg).height);
  });
});
