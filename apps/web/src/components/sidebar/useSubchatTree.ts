import { useEffect, useState } from "react";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { type EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { arrangeTree, groupStarter, startedByAgent, type Branch } from "./subchatTree";

type Group = {
  readonly members: readonly EnvironmentThreadShell[];
  readonly group: { readonly id: string };
  readonly section: string;
  readonly collapsed: boolean;
};

/** Draws each open group as a tree: the chat that started the others first, the rest under it. */
export function useSubchatTree(input: {
  readonly groups: ReadonlyMap<string, Group>;
  readonly loadedThreads: readonly EnvironmentThreadShell[];
  readonly route: string | null;
  /** Project folders draw active groups without a heading, so nothing there can be collapsed. */
  readonly inFolders: boolean;
  readonly outlines: ReadonlyMap<string, Group>;
  /** Every listed thread key, and those outside a collapsed group, both in order. */
  readonly listedKeys: readonly string[];
  readonly openKeys: readonly string[];
}) {
  const { groups, route } = input;
  const [closed, setClosed] = useState<ReadonlySet<string>>(() => new Set());
  const rows = new Map<string, Branch>();
  const order = new Map<string, string[]>();
  const parentOf = new Map<string, string>();
  const owners = new Map<string, string>();
  const loadedByGroup = new Map<string, EnvironmentThreadShell[]>();
  for (const thread of input.loadedThreads) {
    if (!thread.group || thread.archivedAt !== null) continue;
    const loaded = loadedByGroup.get(thread.group.id);
    if (loaded) loaded.push(thread);
    else loadedByGroup.set(thread.group.id, [thread]);
  }
  for (const [id, outline] of groups) {
    const headless = input.inFolders && outline.section === "active";
    if (outline.collapsed && !headless) continue;
    const starter = groupStarter(outline.members, loadedByGroup.get(outline.group.id) ?? []);
    if (!starter) continue;
    const keyOf = (t: EnvironmentThreadShell) =>
      scopedThreadKey(scopeThreadRef(t.environmentId, t.id));
    const starterKey = keyOf(starter);
    const parents = new Map<string, string>();
    for (const thread of outline.members) {
      if (thread === starter || !startedByAgent(thread)) continue;
      parents.set(keyOf(thread), starterKey);
      parentOf.set(keyOf(thread), starterKey);
    }
    const keys = [starterKey, ...outline.members.filter((t) => t !== starter).map(keyOf)];
    const tree = arrangeTree(keys, parents, closed, headless ? 0 : 1);
    order.set(id, [...tree.keys()]);
    for (const key of keys) owners.set(key, id);
    for (const [key, row] of tree) rows.set(key, row);
  }
  const toggle = (key: string) =>
    setClosed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  // Direct navigation to a hidden child reveals its branch.
  const ancestors = new Set<string>();
  let nextParent = route ? parentOf.get(route) : undefined;
  while (nextParent && !ancestors.has(nextParent)) {
    ancestors.add(nextParent);
    nextParent = parentOf.get(nextParent);
  }
  const path = JSON.stringify([...ancestors]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- follows the router: opening a hidden child reveals it
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- only clears collapsed ancestors
    setClosed((prev) => {
      const open: string[] = JSON.parse(path);
      if (!open.some((k) => prev.has(k))) return prev;
      const next = new Set(prev);
      for (const key of open) next.delete(key);
      return next;
    });
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- reopening the same child must reveal it again
  }, [route, path]);
  const visibleKeys = (keys: readonly string[]) => {
    const seen = new Set<string>();
    return keys.flatMap((key) => {
      const group = owners.get(key);
      if (!group) return [key];
      if (seen.has(group)) return [];
      seen.add(group);
      return order.get(group) ?? [];
    });
  };
  const open = new Set(input.openKeys);
  return {
    tree: { rows, order, toggle, visibleKeys },
    /** The keys on screen, in the order the trees put them. */
    orderedThreadKeys: visibleKeys(
      input.listedKeys.filter(
        (key) =>
          open.has(key) || (input.inFolders && input.outlines.get(key)?.section === "active"),
      ),
    ),
  };
}
