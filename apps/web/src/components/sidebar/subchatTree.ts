type Member = {
  readonly id: string;
  readonly createdAt: string;
  readonly archivedAt: string | null;
};

/** The app is not told who started a chat, but the id of one an agent started says so. */
export const startedByAgent = (thread: { readonly id: string }) =>
  /^(thread:)?mcp:/.test(thread.id);

/**
 * T3 keeps no parent on a chat an agent started, but puts it in the group of the chat that
 * started it. So the group's oldest chat is the parent of the ones agents added after it.
 * Null when that chat is not listed here, or was itself started from a chat that is not loaded.
 */
export function groupStarter<T extends Member>(
  listed: readonly T[],
  loaded: readonly T[],
): T | null {
  const oldest = [...loaded].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
  if (!oldest || oldest.id.startsWith("mcp:launch:")) return null;
  const starter = listed.find((thread) => thread.id === oldest.id);
  if (!starter) return null;
  return listed.some((thread) => thread !== starter && startedByAgent(thread)) ? starter : null;
}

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
  /** 1 under a group heading, which the first chats hang from. */
  baseDepth = 0,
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
  for (const key of roots)
    visit(key, baseDepth, false, baseDepth > 0 && key !== roots.at(-1) ? [baseDepth] : []);
  for (const key of keys) if (!visited.has(key)) visit(key, baseDepth, false, []);
  return rows;
}
