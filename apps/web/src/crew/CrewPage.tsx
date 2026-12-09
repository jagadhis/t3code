import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { useNavigate } from "@tanstack/react-router";
import { T, useGT } from "gt-react";

import { isElectron } from "../env";
import { useQuietThreadShells } from "../state/entities";
import { buildThreadRouteParams } from "../threadRoutes";
import { WorkspaceBreadcrumb, WorkspaceBreadcrumbItem } from "../components/WorkspaceBreadcrumb";
import { WorkspacePageHeader } from "../components/WorkspacePageHeader";
import { SharedTooltipTrigger } from "../components/ui/shared-tooltip";
import { SidebarInset } from "../components/ui/sidebar";
import {
  crewMemberName,
  useCrewThreads,
  useCrewWaiting,
  type CrewThread,
  type CrewThreadsPayload,
  type CrewWaitingItem,
} from "./crewFeed";

const WAITING_KIND_ORDER = [
  "production check",
  "sign-in/credential",
  "merge/restart",
  "decision",
  "review/feedback",
  "other",
];

const kindRank = (kind: string) => {
  const rank = WAITING_KIND_ORDER.indexOf(kind);
  return rank === -1 ? WAITING_KIND_ORDER.length : rank;
};

function groupWaiting(items: ReadonlyArray<CrewWaitingItem>) {
  const groups = new Map<string, CrewWaitingItem[]>();
  for (const item of items) groups.set(item.kind, [...(groups.get(item.kind) ?? []), item]);
  return [...groups]
    .toSorted(([a], [b]) => kindRank(a) - kindRank(b))
    .map(([kind, rows]) => ({
      kind,
      rows: rows.toSorted(
        (a, b) =>
          Number(b.stream === "sprint") - Number(a.stream === "sprint") || b.ageDays - a.ageDays,
      ),
    }));
}

interface CrewAtWorkRow {
  readonly shell: EnvironmentThreadShell;
  readonly crew: CrewThread;
}

function groupCrewAtWork(
  payload: CrewThreadsPayload,
  shells: ReadonlyArray<EnvironmentThreadShell>,
) {
  const groups = new Map<string, CrewAtWorkRow[]>();
  for (const shell of shells) {
    if (!Object.hasOwn(payload.threads, shell.id)) continue;
    const crew = payload.threads[shell.id];
    if (!crew?.member) continue;
    groups.set(crew.member, [...(groups.get(crew.member) ?? []), { shell, crew }]);
  }
  return [...groups].toSorted(([a], [b]) => a.localeCompare(b));
}

export function CrewPage() {
  const gt = useGT();
  const threads = useCrewThreads();
  const waiting = useCrewWaiting();
  const offline = threads === null || waiting === null;

  return (
    <SidebarInset className="h-dvh min-h-0 overflow-hidden overscroll-y-none">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden bg-background">
        <WorkspacePageHeader electron={isElectron} className="border-b border-border">
          <WorkspaceBreadcrumb ariaLabel={gt`Crew breadcrumb`}>
            <WorkspaceBreadcrumbItem current>
              <h1 className="truncate">
                <T>Crew</T>
              </h1>
            </WorkspaceBreadcrumbItem>
          </WorkspaceBreadcrumb>
        </WorkspacePageHeader>
        <div className="scrollbar-gutter-both min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 py-6">
            {offline ? (
              <p className="text-sm text-muted-foreground">
                <T>
                  Crew feed is offline. Start it with{" "}
                  <code>bun ~/agents/.agents/scripts/crew-feed.ts serve</code>.
                </T>
              </p>
            ) : (
              <>
                {waiting ? <WaitingSection items={waiting.waiting} /> : null}
                {threads ? <CrewAtWorkSection payload={threads} /> : null}
              </>
            )}
          </div>
        </div>
      </div>
    </SidebarInset>
  );
}

function WaitingSection({ items }: { items: ReadonlyArray<CrewWaitingItem> }) {
  const gt = useGT();
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium text-foreground">
        <T>Waiting on you</T>
      </h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          <T>Nothing waits on you.</T>
        </p>
      ) : (
        groupWaiting(items).map((group) => (
          <div key={group.kind} className="flex flex-col gap-1">
            <h3 className="text-xs font-medium text-muted-foreground">{group.kind}</h3>
            <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
              {group.rows.map((item) => (
                <li key={`${item.brief}:${item.short}`} className="flex flex-col gap-0.5 px-3 py-2">
                  <div className="flex min-w-0 items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                      {item.title ?? item.brief}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {crewMemberName(item.owner)} ·{" "}
                      {gt({ context: "age in days, abbreviated" })`${{ days: item.ageDays }} d`}
                    </span>
                  </div>
                  <SharedTooltipTrigger
                    render={<span className="text-xs text-secondary-label" />}
                    label={<span className="block max-w-96">{item.action}</span>}
                  >
                    {item.short}
                  </SharedTooltipTrigger>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

function CrewAtWorkSection({ payload }: { payload: CrewThreadsPayload }) {
  const navigate = useNavigate();
  const shells = useQuietThreadShells();
  const groups = groupCrewAtWork(payload, shells);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium text-foreground">
        <T>Crew at work</T>
      </h2>
      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          <T>No crew thread is open here.</T>
        </p>
      ) : (
        groups.map(([member, rows]) => (
          <div key={member} className="flex flex-col gap-1">
            <h3 className="text-xs font-medium text-muted-foreground">{crewMemberName(member)}</h3>
            <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
              {rows.map(({ shell, crew }) => (
                <li key={`${shell.environmentId}:${shell.id}`}>
                  <button
                    type="button"
                    className="flex w-full min-w-0 flex-col gap-0.5 px-3 py-2 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                    onClick={() =>
                      void navigate({
                        to: "/$environmentId/$threadId",
                        params: buildThreadRouteParams(
                          scopeThreadRef(shell.environmentId, shell.id),
                        ),
                      })
                    }
                  >
                    <span className="truncate text-sm text-foreground">{shell.title}</span>
                    {crew.brief ? (
                      <span className="truncate text-xs text-secondary-label">
                        {crew.stage ? `${crew.brief} · ${crew.stage}` : crew.brief}
                      </span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
