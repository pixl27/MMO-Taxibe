import { describe, expect, it } from 'vitest';
import { skillTreeLayout } from './skill-tree-layout.ts';

describe('skill tree layout', () => {
  it('puts a path in one column, bottom to top, and loose skills by family', () => {
    const layout = skillTreeLayout([
      { id: 'b', family: 'f', prerequisites: ['a'] },
      { id: 'a', family: 'f', prerequisites: [] },
      { id: 'c', family: 'g', prerequisites: ['b'] },
      { id: 'x', family: 'g', prerequisites: [] },
      { id: 'y', family: 'g', prerequisites: [] },
    ]);
    expect(layout.nodes).toEqual([
      { id: 'a', column: 0, row: 0, linked: false },
      { id: 'b', column: 0, row: 1, linked: true },
      { id: 'c', column: 0, row: 2, linked: true },
      { id: 'x', column: 1, row: 0, linked: false },
      { id: 'y', column: 1, row: 1, linked: false },
    ]);
    expect(layout.columns).toEqual([
      { family: 'f', path: true },
      { family: 'g', path: false },
    ]);
    expect(layout.rows).toBe(3);
  });
});
