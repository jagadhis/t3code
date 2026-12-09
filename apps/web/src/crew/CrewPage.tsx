/* oxlint-disable t3code/no-untranslated-copy -- the crew's own tool, English only; the Crew page strings are not in the translation catalog */
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { useNavigate } from "@tanstack/react-router";
import * as DateTime from "effect/DateTime";
import { T, useGT } from "gt-react";
import { useEffect, useState } from "react";

import { isElectron } from "../env";
import { useHandleNewThread } from "../hooks/useHandleNewThread";
import { useProjects, useThreadUpdatedAt } from "../state/entities";
import { useQuietThreadShells } from "../state/entities";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { toastManager } from "../components/ui/toast";
import { readLocalApi } from "../localApi";
import { buildThreadRouteParams } from "../threadRoutes";
import { WorkspaceBreadcrumb, WorkspaceBreadcrumbItem } from "../components/WorkspaceBreadcrumb";
import { WorkspacePageHeader } from "../components/WorkspacePageHeader";
import { SharedTooltipTrigger } from "../components/ui/shared-tooltip";
import { SidebarInset } from "../components/ui/sidebar";
import { prLabel } from "./CrewChip";
import {
  crewContinuePrompt,
  crewMemberName,
  fetchCrewBrief,
  postWaitingAction,
  type CrewBriefDocument,
  type CrewPr,
  type WaitingAction,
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
  const [member, setMember] = useState<string | null>(null);
  const members = [
    ...new Set([
      ...(waiting?.waiting ?? []).map((item) => item.owner),
      ...Object.values(threads?.threads ?? {}).flatMap((thread) =>
        thread.member ? [thread.member] : [],
      ),
    ]),
  ].toSorted();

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
                <TodayStrip threads={threads} waiting={waiting} />
                <MemberFilter members={members} value={member} onChange={setMember} />
                {waiting ? (
                  <WaitingSection
                    items={waiting.waiting.filter(
                      (item) => member === null || item.owner === member,
                    )}
                  />
                ) : null}
                {threads ? <CrewAtWorkSection payload={threads} member={member} /> : null}
              </>
            )}
          </div>
        </div>
      </div>
    </SidebarInset>
  );
}

function TodayStrip({
  threads,
  waiting,
}: {
  threads: CrewThreadsPayload | null | undefined;
  waiting: { readonly waiting: ReadonlyArray<CrewWaitingItem> } | null | undefined;
}) {
  const items = waiting?.waiting ?? [];
  const rows = Object.values(threads?.threads ?? {}).filter((thread) => thread.member);
  const sprint = items.filter((item) => item.stream === "sprint").length;
  const old = items.filter((item) => item.ageDays >= 3).length;
  const failing = rows
    .flatMap((thread) => thread.prs ?? [])
    .filter((pr) => pr.checks === "failing");
  const stat = (value: number, label: string, tone?: string) => (
    <div className="flex min-w-24 flex-col rounded-md border border-border px-3 py-2">
      <span
        className={`text-lg font-medium tabular-nums ${value > 0 && tone ? tone : "text-foreground"}`}
      >
        {value}
      </span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
  return (
    <div className="flex flex-wrap gap-2">
      {stat(items.length, "waiting on you", "text-warning")}
      {stat(sprint, "in the sprint")}
      {stat(old, "waiting 3+ days", "text-warning")}
      {stat(rows.length, "crew threads")}
      {stat(failing.length, "PRs failing checks", "text-destructive")}
    </div>
  );
}

function StaleBadge({ shell, now }: { shell: EnvironmentThreadShell; now: number }) {
  const updated = useThreadUpdatedAt(scopeThreadRef(shell.environmentId, shell.id));
  if (updated === null) return null;
  const days = Math.floor((now - DateTime.toEpochMillis(updated)) / 86_400_000);
  if (days < 1) return null;
  return <span className="shrink-0 text-xs text-warning">idle {days} d</span>;
}

function MemberFilter({
  members,
  value,
  onChange,
}: {
  members: ReadonlyArray<string>;
  value: string | null;
  onChange: (member: string | null) => void;
}) {
  if (members.length < 2) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      <Button
        size="compact"
        variant={value === null ? "default" : "outline"}
        onClick={() => onChange(null)}
      >
        <T>Everyone</T>
      </Button>
      {members.map((member) => (
        <Button
          key={member}
          size="compact"
          variant={value === member ? "default" : "outline"}
          onClick={() => onChange(value === member ? null : member)}
        >
          {crewMemberName(member)}
        </Button>
      ))}
    </div>
  );
}

export function useContinueBrief() {
  const { handleNewThread, defaultProjectRef } = useHandleNewThread();
  const projects = useProjects();
  return (brief: string) => {
    const workspace = projects.find(
      (project) =>
        project.archivedAt == null && project.workspaceRoot.replace(/\/+$/, "").endsWith("/agents"),
    );
    const ref = workspace
      ? { environmentId: workspace.environmentId, projectId: workspace.id }
      : defaultProjectRef;
    if (!ref) {
      toastManager.add({ type: "error", title: "No project to start the thread in" });
      return;
    }
    void handleNewThread(ref, { prompt: crewContinuePrompt(brief) });
  };
}

function PrBadges({ prs }: { prs: ReadonlyArray<CrewPr> }) {
  return prs.map((pr) => (
    <button
      key={pr.ref}
      type="button"
      className={`rounded border border-border px-1.5 py-0.5 text-xs hover:bg-accent ${pr.checks === "failing" ? "text-destructive" : "text-secondary-label"}`}
      onClick={() => void readLocalApi()?.shell.openExternal(pr.url)}
    >
      {pr.ref} · {prLabel(pr)}
    </button>
  ));
}

function BriefViewer({ brief }: { brief: string }) {
  const [doc, setDoc] = useState<CrewBriefDocument | null | undefined>(undefined);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- loads the brief text from the local feed while mounted and ignores a late answer after unmount
  useEffect(() => {
    let live = true;
    void fetchCrewBrief(brief).then((next) => {
      if (live) setDoc(next);
    });
    return () => {
      live = false;
    };
  }, [brief]);
  if (doc === undefined) {
    return (
      <p className="text-xs text-muted-foreground">
        <T>Loading the brief…</T>
      </p>
    );
  }
  if (doc === null) {
    return (
      <p className="text-xs text-muted-foreground">
        <T>The brief could not be read.</T>
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{doc.path}</span>
      <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 text-xs">
        {doc.markdown}
      </pre>
    </div>
  );
}

function WaitingRow({ item }: { item: CrewWaitingItem }) {
  const gt = useGT();
  const continueBrief = useContinueBrief();
  const [mode, setMode] = useState<"answer" | "brief" | null>(null);
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState(false);
  if (gone) return null;
  const act = async (action: WaitingAction, body: { said?: string }) => {
    setBusy(true);
    const error = await postWaitingAction(action, { brief: item.brief, ...body });
    setBusy(false);
    if (error) {
      toastManager.add({ type: "error", title: "Could not record that", description: error });
      return;
    }
    toastManager.add({ type: "success", title: `Recorded on ${item.brief}` });
    setGone(true);
  };
  return (
    <li className="flex flex-col gap-1.5 px-3 py-2">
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
      <div className="flex flex-wrap gap-1.5">
        <Button
          size="compact"
          disabled={busy}
          onClick={() => void act("done", { said: "Done, from the Crew page." })}
        >
          <T>Done</T>
        </Button>
        <Button
          size="compact"
          variant="outline"
          disabled={busy}
          onClick={() => setMode(mode === "answer" ? null : "answer")}
        >
          <T>Answer…</T>
        </Button>
        <Button
          size="compact"
          variant="outline"
          disabled={busy}
          onClick={() => void act("park", { said: "Parked from the Crew page." })}
        >
          <T>Park</T>
        </Button>
        <Button
          size="compact"
          variant="ghost"
          onClick={() => setMode(mode === "brief" ? null : "brief")}
        >
          <T>Brief</T>
        </Button>
        <Button size="compact" variant="ghost" onClick={() => continueBrief(item.brief)}>
          <T>Continue in a thread</T>
        </Button>
      </div>
      {mode === "answer" ? (
        <div className="flex flex-col gap-1.5">
          <Textarea value={said} onChange={(event) => setSaid(event.target.value)} rows={3} />
          <div>
            <Button
              size="compact"
              disabled={busy || said.trim() === ""}
              onClick={() => void act("answer", { said })}
            >
              <T>Send answer</T>
            </Button>
          </div>
        </div>
      ) : null}
      {mode === "brief" ? <BriefViewer brief={item.brief} /> : null}
    </li>
  );
}

function WaitingSection({ items }: { items: ReadonlyArray<CrewWaitingItem> }) {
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
                <WaitingRow key={`${item.brief}:${item.short}`} item={item} />
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

function CrewAtWorkSection({
  payload,
  member,
}: {
  payload: CrewThreadsPayload;
  member: string | null;
}) {
  const continueBrief = useContinueBrief();
  const navigate = useNavigate();
  const shells = useQuietThreadShells();
  const groups = groupCrewAtWork(payload, shells).filter(
    ([name]) => member === null || name === member,
  );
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
                    <span className="flex min-w-0 items-baseline gap-2">
                      <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                        {shell.title}
                        {crew.waiting ? <span className="text-warning"> ●</span> : null}
                      </span>
                      <StaleBadge shell={shell} now={Date.parse(payload.generatedAt)} />
                    </span>
                    {crew.brief ? (
                      <span className="truncate text-xs text-secondary-label">
                        {crew.stage ? `${crew.brief} · ${crew.stage}` : crew.brief}
                      </span>
                    ) : null}
                  </button>
                  {crew.brief ? (
                    <div className="flex flex-wrap items-center gap-1.5 px-3 pb-2">
                      <PrBadges prs={crew.prs ?? []} />
                      <Button
                        size="compact"
                        variant="ghost"
                        onClick={() => continueBrief(crew.brief!)}
                      >
                        <T>Continue in a new thread</T>
                      </Button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
