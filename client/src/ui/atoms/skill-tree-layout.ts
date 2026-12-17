// Atom: where each skill of a role sits in the Training Center tree, drawn bottom to top. A path
// (skills linked by prerequisites) is one column: its first skill at the bottom, each next one
// above the one it needs. Skills outside any path are stacked by family in columns of their own.
// Pure, so it is tested without a page.

export interface TreeSkill {
  readonly id: string;
  readonly family: string;
  readonly prerequisites: readonly string[];
}

export interface TreeNode {
  readonly id: string;
  /** 0-based, left to right. */
  readonly column: number;
  /** 0 is the bottom row. */
  readonly row: number;
  /** Draw a link down to the node below (its prerequisite). */
  readonly linked: boolean;
}

export interface TreeColumn {
  /** Family of the column's bottom skill, for its label. */
  readonly family: string;
  /** A path (true) or loose skills (false). */
  readonly path: boolean;
}

export interface TreeLayout {
  readonly nodes: readonly TreeNode[];
  readonly columns: readonly TreeColumn[];
  readonly rows: number;
}

export function skillTreeLayout(skills: readonly TreeSkill[]): TreeLayout {
  const byId = new Map(skills.map((s) => [s.id, s]));
  const needed = new Set(skills.flatMap((s) => s.prerequisites.filter((id) => byId.has(id))));
  const above = new Map<string, string[]>();
  for (const s of skills) {
    for (const need of s.prerequisites) {
      if (byId.has(need)) above.set(need, [...(above.get(need) ?? []), s.id]);
    }
  }
  const nodes: TreeNode[] = [];
  const columns: TreeColumn[] = [];
  const placed = new Set<string>();

  // Paths: from each skill that needs nothing but is needed by others, climb its dependents
  for (const root of skills) {
    if (root.prerequisites.some((id) => byId.has(id)) || !needed.has(root.id)) continue;
    let level = [root.id];
    let row = 0;
    const first = columns.length;
    let width = 1;
    while (level.length > 0) {
      width = Math.max(width, level.length);
      level.forEach((id, i) => {
        placed.add(id);
        nodes.push({ id, column: first + i, row, linked: row > 0 });
      });
      level = [...new Set(level.flatMap((id) => above.get(id) ?? []))].filter(
        (id) => !placed.has(id),
      );
      row++;
    }
    for (let i = 0; i < width; i++) columns.push({ family: root.family, path: true });
  }

  // Loose skills, a column per family
  const loose = skills.filter((s) => !placed.has(s.id));
  for (const family of new Set(loose.map((s) => s.family))) {
    const column = columns.length;
    columns.push({ family, path: false });
    loose
      .filter((s) => s.family === family)
      .forEach((s, row) => nodes.push({ id: s.id, column, row, linked: false }));
  }
  return { nodes, columns, rows: Math.max(0, ...nodes.map((n) => n.row + 1)) };
}
