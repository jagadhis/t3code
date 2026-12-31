import { useState, useEffect } from "react";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { type EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { arrangeTree, type Relations, type Branch } from "./subchatTree";

type Group = { members: readonly EnvironmentThreadShell[]; group: { name: string } };
declare global {
  interface Window {
    subchatTree?: { read: () => Promise<Relations | null> };
  }
}

export function useSubchatTree(groups: ReadonlyMap<string, Group>, route: string | null) {
  const [links, setLinks] = useState<Relations | null>(null);
  const [closed, setClosed] = useState<ReadonlySet<string>>(() => new Set());
  const candidates = [...groups.entries()].filter(([, g]) => g.group.name.startsWith("🎛"));
  const signature = JSON.stringify(
    candidates.map(([id, g]) => [id, g.members.map((t) => t.id).sort()]),
  );
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reads the tree from the desktop bridge
  useEffect(() => {
    if (!window.subchatTree || signature === "[]") return;
    let stale = false;
    void window.subchatTree
      .read()
      .then((result) => {
        if (!stale) setLinks(result);
      })
      .catch(() => {
        if (!stale) setLinks(null);
      });
    return () => {
      stale = true;
    };
  }, [signature]);
  const rows = new Map<string, Branch>();
  const order = new Map<string, string[]>();
  const parentOf = new Map<string, string>();
  const owners = new Map<string, string>();
  if (links) {
    const creator = new Map(links.edges.map((edge) => [edge.child, edge.parent]));
    for (const [id, g] of candidates) {
      if (!g.members.every((t) => t.environmentId === links.environment)) continue;
      const keys = new Map<string, string>(
        g.members.map((t) => [t.id, scopedThreadKey(scopeThreadRef(t.environmentId, t.id))]),
      );
      const parents = new Map<string, string>();
      for (const [tid, key] of keys) {
        const parent = keys.get(creator.get(tid) ?? "");
        if (parent) {
          parents.set(key, parent);
          parentOf.set(key, parent);
        }
      }
      if (!parents.size) continue;
      const tree = arrangeTree([...keys.values()], parents, closed);
      order.set(id, [...tree.keys()]);
      for (const key of keys.values()) owners.set(key, id);
      for (const [key, row] of tree) rows.set(key, row);
    }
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
  return {
    rows,
    order,
    toggle,
    visibleKeys: (keys: readonly string[]) => {
      const seen = new Set<string>();
      return keys.flatMap((key) => {
        const group = owners.get(key);
        if (!group) return [key];
        if (seen.has(group)) return [];
        seen.add(group);
        return order.get(group) ?? [];
      });
    },
  };
}
