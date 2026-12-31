import { describe, expect, it } from "vite-plus/test";
import { arrangeTree, groupStarter } from "./subchatTree";

const chat = (id: string, minute: number) => ({
  id,
  createdAt: `2026-01-01T00:${String(minute).padStart(2, "0")}:00.000Z`,
  archivedAt: null,
});

describe("groupStarter", () => {
  const starter = chat("a", 0);
  const child = chat("mcp:launch:b", 5);

  it("takes the oldest chat as the one that started the others", () => {
    expect(groupStarter([child, starter], [child, starter])).toBe(starter);
  });
  it("draws no tree when the starter sits in another section", () => {
    expect(groupStarter([child, chat("mcp:launch:c", 6)], [child, starter])).toBeNull();
  });
  it("draws no tree when the oldest chat left was itself started by another", () => {
    const later = chat("mcp:launch:c", 6);
    expect(groupStarter([child, later], [child, later])).toBeNull();
  });
  it("draws no tree for chats the user grouped by hand", () => {
    const other = chat("d", 5);
    expect(groupStarter([starter, other], [starter, other])).toBeNull();
  });
});

describe("arrangeTree under a heading", () => {
  const parents = new Map([
    ["b", "a"],
    ["c", "a"],
  ]);

  it("hangs the starter from the heading and the rest from the starter", () => {
    const rows = arrangeTree(["a", "b", "c", "user"], parents, new Set(), 1);
    expect([...rows].map(([key, row]) => [key, row.depth, row.rails])).toEqual([
      ["a", 1, [1]],
      ["b", 2, [1, 2]],
      ["c", 2, [1]],
      ["user", 1, []],
    ]);
  });
  it("hides the chats under a closed starter", () => {
    expect([...arrangeTree(["a", "b", "c"], parents, new Set(["a"]), 1).keys()]).toEqual(["a"]);
  });
});
