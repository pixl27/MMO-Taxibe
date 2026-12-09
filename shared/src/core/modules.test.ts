import { describe, expect, it } from 'vitest';
import { ModuleOrderError, orderModules, type ModuleDefinition } from './modules.ts';

const ids = (modules: ModuleDefinition[]): string[] => modules.map((m) => m.id);

describe('orderModules', () => {
  it('puts dependencies first', () => {
    const ordered = orderModules([
      { id: 'crew', dependsOn: ['passengers', 'driving'] },
      { id: 'passengers', dependsOn: ['lines'] },
      { id: 'driving' },
      { id: 'lines' },
    ]);
    const order = ids(ordered);
    expect(order.indexOf('lines')).toBeLessThan(order.indexOf('passengers'));
    expect(order.indexOf('passengers')).toBeLessThan(order.indexOf('crew'));
    expect(order.indexOf('driving')).toBeLessThan(order.indexOf('crew'));
  });

  it('gives the same order whatever the discovery order', () => {
    const list: ModuleDefinition[] = [{ id: 'b' }, { id: 'a' }, { id: 'c', dependsOn: ['b'] }];
    expect(ids(orderModules(list))).toEqual(ids(orderModules([...list].reverse())));
  });

  it('reports unknown dependencies and duplicates', () => {
    try {
      orderModules([{ id: 'a', dependsOn: ['ghost'] }, { id: 'b' }, { id: 'b' }]);
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ModuleOrderError);
      const problems = (error as ModuleOrderError).problems.join('\n');
      expect(problems).toContain('unknown module "ghost"');
      expect(problems).toContain('duplicate module id "b"');
    }
  });

  it('reports cycles', () => {
    expect(() =>
      orderModules([
        { id: 'a', dependsOn: ['b'] },
        { id: 'b', dependsOn: ['a'] },
      ]),
    ).toThrow(/dependency cycle/);
  });
});
