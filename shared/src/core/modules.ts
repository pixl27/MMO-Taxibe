// Module ordering shared by the client app shell and the server bootstrap.
// Modules declare their dependencies by id; Core starts them in dependency order.

export interface ModuleDefinition {
  /** Unique id, matching the module folder name, e.g. "police". */
  readonly id: string;
  /** Ids of modules that must be initialized first. */
  readonly dependsOn?: readonly string[];
}

export class ModuleOrderError extends Error {
  readonly problems: readonly string[];
  constructor(problems: readonly string[]) {
    super(`Cannot order modules:\n- ${problems.join('\n- ')}`);
    this.name = 'ModuleOrderError';
    this.problems = problems;
  }
}

/**
 * Returns the modules sorted so every module comes after its dependencies.
 * The result doesn't depend on discovery order (ties are broken by id).
 * Throws ModuleOrderError for duplicate ids, unknown dependencies or cycles.
 */
export function orderModules<M extends ModuleDefinition>(modules: readonly M[]): M[] {
  const problems: string[] = [];
  const byId = new Map<string, M>();
  for (const module of modules) {
    if (byId.has(module.id)) problems.push(`duplicate module id "${module.id}"`);
    byId.set(module.id, module);
  }
  for (const module of modules) {
    for (const dep of module.dependsOn ?? []) {
      if (!byId.has(dep)) problems.push(`"${module.id}" depends on unknown module "${dep}"`);
    }
  }
  if (problems.length > 0) throw new ModuleOrderError(problems);

  const ordered: M[] = [];
  const state = new Map<string, 'visiting' | 'done'>();
  const visit = (id: string, path: string[]): void => {
    const current = state.get(id);
    if (current === 'done') return;
    if (current === 'visiting') {
      problems.push(`dependency cycle: ${[...path, id].join(' → ')}`);
      return;
    }
    state.set(id, 'visiting');
    const module = byId.get(id) as M;
    for (const dep of [...(module.dependsOn ?? [])].sort()) visit(dep, [...path, id]);
    state.set(id, 'done');
    ordered.push(module);
  };
  for (const id of [...byId.keys()].sort()) visit(id, []);

  if (problems.length > 0) throw new ModuleOrderError(problems);
  return ordered;
}
