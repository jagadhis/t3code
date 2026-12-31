export type Relations = { environment: string; edges: { parent: string; child: string }[] };
export type Branch = {
  depth: number;
  hasChildren: boolean;
  parent?: string;
  collapsed: boolean;
  /** Depths whose line runs on below this row, towards a later sibling. */
  rails: readonly number[];
};
export function arrangeTree(
  keys: readonly string[],
  parents: ReadonlyMap<string, string>,
  closed: ReadonlySet<string>,
) {
  const allowed = new Set(keys);
  const children = new Map<string, string[]>();
  const roots: string[] = [];
  for (const key of keys) {
    const parent = parents.get(key);
    if (!parent || !allowed.has(parent) || key === parent) {
      roots.push(key);
      continue;
    }
    const siblings = children.get(parent) ?? [];
    siblings.push(key);
    children.set(parent, siblings);
  }
  const rows = new Map<string, Branch>();
  const visited = new Set<string>();
  function visit(
    key: string,
    depth: number,
    hidden: boolean,
    rails: readonly number[],
    parent?: string,
  ) {
    if (visited.has(key)) return;
    visited.add(key);
    const collapsed = closed.has(key);
    if (!hidden)
      rows.set(key, {
        depth,
        collapsed,
        rails,
        hasChildren: children.has(key),
        ...(parent ? { parent } : {}),
      });
    const siblings = children.get(key) ?? [];
    for (const child of siblings) {
      const next = child === siblings.at(-1) ? rails : [...rails, depth + 1];
      visit(child, depth + 1, hidden || collapsed, next, key);
    }
  }
  for (const key of roots) visit(key, 0, false, []);
  for (const key of keys) if (!visited.has(key)) visit(key, 0, false, []);
  return rows;
}
