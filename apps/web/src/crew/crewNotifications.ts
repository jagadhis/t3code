import type { AnyRouter } from "@tanstack/react-router";

const FEED_WAITING_URL = "http://127.0.0.1:7791/v1/waiting";
const POLL_MS = 60_000;
const SEEN_KEY = "crew:waiting-seen";

interface WaitingRow {
  readonly brief: string;
  readonly short: string;
  readonly title: string | null;
  readonly owner: string;
}

function readSeen(): Set<string> | null {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    return raw === null ? null : new Set(JSON.parse(raw) as string[]);
  } catch {
    return null;
  }
}

const rowKey = (row: WaitingRow) => `${row.brief}:${row.short}`;

/** Tells Jags when the crew starts waiting on him, while the app is open and not in front. */
export function startCrewNotifications(router: AnyRouter): void {
  if (typeof Notification === "undefined") return;
  let seen = readSeen();
  const poll = async () => {
    let rows: WaitingRow[];
    try {
      const response = await fetch(FEED_WAITING_URL);
      if (!response.ok) return;
      rows = ((await response.json()) as { waiting: WaitingRow[] }).waiting;
    } catch {
      return;
    }
    const keys = new Set(rows.map(rowKey));
    // The first read only records what already waits, so opening the app does not announce the backlog.
    const fresh = seen === null ? [] : rows.filter((row) => !seen!.has(rowKey(row)));
    seen = keys;
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify([...keys]));
    } catch {}
    if (fresh.length === 0) return;
    if (Notification.permission === "default")
      await Notification.requestPermission().catch(() => undefined);
    if (
      Notification.permission !== "granted" ||
      (document.visibilityState === "visible" && document.hasFocus())
    )
      return;
    for (const row of fresh.slice(0, 3)) {
      try {
        const notification = new Notification(`Waiting on you · ${row.title ?? row.brief}`, {
          body: row.short,
          tag: `crew:${rowKey(row)}`,
          silent: true,
        });
        notification.addEventListener("click", () => {
          notification.close();
          window.focus();
          void window.desktopBridge?.revealWindow().catch(() => undefined);
          void router.navigate({ to: "/crew" });
        });
      } catch {}
    }
  };
  void poll();
  setInterval(() => void poll(), POLL_MS);
}
