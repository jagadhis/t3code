/* oxlint-disable t3code/no-untranslated-copy -- the crew's own tool, English only */
import { ArrowUpRightIcon, FileTextIcon, PlayIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { Button } from "../components/ui/button";
import { ThreadDetailsControl } from "../components/chat/ThreadDetailsControl";
import { PullRequestGlyph } from "../components/pullRequest/pullRequestIcons";
import { ScrollArea } from "../components/ui/scroll-area";
import { Textarea } from "../components/ui/textarea";
import { toastManager } from "../components/ui/toast";
import {
  THREAD_DETAILS_PANEL_ICON_CLASS,
  THREAD_DETAILS_PANEL_LABEL_CLASS,
} from "../components/chat/threadDetailsPanelStyles";
import { cn } from "../lib/utils";
import { readLocalApi } from "../localApi";
import { useContinueBrief } from "./CrewPage";
import {
  crewMemberName,
  fetchCrewBrief,
  postWaitingAction,
  useCrewThreadAssignment,
  type CrewBriefDocument,
  type CrewPr,
} from "./crewFeed";

const STAGES = [
  "intake",
  "understand",
  "discover",
  "frame",
  "plan",
  "implement",
  "style",
  "review",
  "verify",
  "handoff",
];

const CHECKS_TONE: Record<string, string> = {
  passing: "text-success",
  failing: "text-destructive",
  pending: "text-warning",
};

function Label({ children }: { children: ReactNode }) {
  return <span className="px-2.5 text-2xs font-medium text-muted-foreground">{children}</span>;
}

function StageTrack({ stage }: { stage: string }) {
  const at = STAGES.indexOf(stage);
  if (at < 0) return null;
  return (
    <div
      role="img"
      aria-label={`Stage ${stage}, ${at + 1} of ${STAGES.length}`}
      className="flex gap-0.5 px-2.5"
    >
      {STAGES.map((name, index) => (
        <span
          key={name}
          className={cn(
            "h-1 flex-1 rounded-full",
            index < at ? "bg-foreground/35" : index === at ? "bg-primary" : "bg-border",
          )}
        />
      ))}
    </div>
  );
}

function PrRow({ pr }: { pr: CrewPr }) {
  const number = pr.ref.split("#")[1];
  const tone = CHECKS_TONE[pr.checks];
  const checks =
    pr.checks === "passing"
      ? "checks passing"
      : pr.checks === "failing"
        ? "checks failing"
        : pr.checks === "pending"
          ? "checks running"
          : "no checks";
  const review =
    pr.review === "approved"
      ? "approved"
      : pr.review === "changes_requested"
        ? "changes requested"
        : null;
  return (
    <ThreadDetailsControl
      size="xs"
      variant="ghost"
      part="row"
      onClick={() => void readLocalApi()?.shell.openExternal(pr.url)}
    >
      <PullRequestGlyph.pullRequest
        className={cn(THREAD_DETAILS_PANEL_ICON_CLASS, tone)}
        aria-hidden
      />
      <span className={cn("min-w-0 flex-1 truncate", THREAD_DETAILS_PANEL_LABEL_CLASS)}>
        #{number}
        <span className="font-normal text-muted-foreground">
          {" · "}
          {checks}
          {review ? ` · ${review}` : ""}
        </span>
      </span>
      <ArrowUpRightIcon className={THREAD_DETAILS_PANEL_ICON_CLASS} aria-hidden />
    </ThreadDetailsControl>
  );
}

/** A card of its own under the thread details card: who works this thread, where it stands, what waits on Jags, PRs and the trail. */
export function ThreadCrewCard({
  threadId,
  maxHeight,
}: {
  threadId: string;
  maxHeight?: number | undefined;
}) {
  const assignment = useCrewThreadAssignment(threadId);
  const continueBrief = useContinueBrief();
  const brief = assignment?.brief ?? null;
  const [loaded, setLoaded] = useState<{ brief: string; doc: CrewBriefDocument | null } | null>(
    null,
  );
  const doc = loaded !== null && loaded.brief === brief ? loaded.doc : null;
  const [answering, setAnswering] = useState(false);
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  const [openUpdate, setOpenUpdate] = useState<string | null>(null);
  const [showBrief, setShowBrief] = useState(false);

  // Loads the brief's text and recent updates from the local feed while this thread's panel is mounted.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reads the feed, ignores a late answer after the brief or thread changes
  useEffect(() => {
    let live = true;
    if (brief) {
      void fetchCrewBrief(brief).then((next) => {
        if (live) setLoaded({ brief, doc: next });
      });
    }
    return () => {
      live = false;
    };
  }, [brief]);

  if (!assignment) return null;

  const act = async (action: "done" | "answer", body: { said: string }) => {
    if (!brief) return;
    setBusy(true);
    const error = await postWaitingAction(action, { brief, ...body });
    setBusy(false);
    if (error) {
      toastManager.add({ type: "error", title: "Could not record that", description: error });
      return;
    }
    toastManager.add({ type: "success", title: `Recorded on ${brief}` });
    setAnswering(false);
    setSaid("");
  };
  const prs = assignment.prs ?? [];
  const updates = doc?.updates?.slice(0, 3) ?? [];

  return (
    <div
      className="dropdown-glass isolate contain-paint grid shrink-0 grid-rows-[minmax(0,1fr)] overflow-hidden rounded-2xl"
      style={maxHeight === undefined ? undefined : { maxHeight }}
      data-thread-crew-card
    >
      <ScrollArea scrollFade className="min-h-0">
        <div className="flex flex-col gap-3 py-2.5">
          <div className="flex flex-col gap-1.5">
            <div className="flex min-w-0 items-center gap-2 px-2.5">
              <span
                aria-hidden
                className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/12 text-2xs font-semibold text-primary"
              >
                {assignment.member.charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                {crewMemberName(assignment.member)}
              </span>
              {assignment.stage ? (
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-2xs text-muted-foreground">
                  {assignment.stage}
                </span>
              ) : null}
            </div>
            {assignment.title ? (
              <p className="line-clamp-2 px-2.5 text-xs text-secondary-label">{assignment.title}</p>
            ) : null}
            {assignment.stage ? <StageTrack stage={assignment.stage} /> : null}
          </div>

          {assignment.waiting ? (
            <div className="mx-2 flex flex-col gap-2 rounded-lg border border-warning/40 bg-warning/5 p-2.5">
              <div className="flex flex-col gap-0.5">
                <span className="text-2xs font-medium text-warning">Waiting on you</span>
                <span className="text-xs text-foreground">{assignment.waiting}</span>
              </div>
              <div className="flex gap-1.5">
                <Button
                  size="compact"
                  disabled={busy}
                  onClick={() => void act("done", { said: "Done, from the thread panel." })}
                >
                  Done
                </Button>
                <Button
                  size="compact"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setAnswering(!answering)}
                >
                  Answer…
                </Button>
              </div>
              {answering ? (
                <div className="flex flex-col gap-1.5">
                  <Textarea
                    value={said}
                    onChange={(event) => setSaid(event.target.value)}
                    rows={3}
                  />
                  <div>
                    <Button
                      size="compact"
                      disabled={busy || said.trim() === ""}
                      onClick={() => void act("answer", { said })}
                    >
                      Send answer
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {assignment.next ? (
            <div className="flex flex-col gap-0.5">
              <Label>Next</Label>
              <p className="px-2.5 text-xs text-secondary-label">{assignment.next}</p>
            </div>
          ) : null}

          {prs.length > 0 ? (
            <div className="flex flex-col gap-0.5">
              <Label>Pull requests</Label>
              {prs.map((pr) => (
                <PrRow key={pr.ref} pr={pr} />
              ))}
            </div>
          ) : null}

          {updates.length > 0 ? (
            <div className="flex flex-col gap-0.5">
              <Label>Latest updates</Label>
              <ol className="flex flex-col">
                {updates.map((update) => {
                  const open = openUpdate === update.file;
                  return (
                    <li key={update.file}>
                      <button
                        type="button"
                        aria-expanded={open}
                        className="flex w-full min-w-0 flex-col gap-0.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-black/[0.035] dark:hover:bg-white/[0.08]"
                        onClick={() => setOpenUpdate(open ? null : update.file)}
                      >
                        <span className="flex min-w-0 items-baseline gap-2">
                          <span
                            className={cn(
                              "min-w-0 flex-1 text-xs text-foreground",
                              open ? "" : "truncate",
                            )}
                          >
                            {update.title}
                          </span>
                          <span className="shrink-0 text-2xs text-muted-foreground tabular-nums">
                            {update.date.slice(5)}
                          </span>
                        </span>
                        {open && update.outcome ? (
                          <span className="whitespace-pre-wrap text-xs text-secondary-label">
                            {update.outcome}
                          </span>
                        ) : null}
                        {open && update.by ? (
                          <span className="text-2xs text-muted-foreground">
                            by {crewMemberName(update.by)}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : null}

          {brief ? (
            <div className="flex flex-col gap-0.5 border-t border-border/65 pt-2">
              <ThreadDetailsControl
                size="xs"
                variant="ghost"
                part="row"
                onClick={() => setShowBrief(!showBrief)}
              >
                <FileTextIcon className={THREAD_DETAILS_PANEL_ICON_CLASS} aria-hidden />
                <span className={cn("min-w-0 flex-1 truncate", THREAD_DETAILS_PANEL_LABEL_CLASS)}>
                  {showBrief ? "Hide brief" : "Read brief"}
                  <span className="font-normal text-muted-foreground"> · {brief}</span>
                </span>
              </ThreadDetailsControl>
              {showBrief ? (
                <pre className="mx-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-2 text-2xs">
                  {doc?.markdown ?? "Loading…"}
                </pre>
              ) : null}
              <ThreadDetailsControl
                size="xs"
                variant="ghost"
                part="row"
                onClick={() => continueBrief(brief)}
              >
                <PlayIcon className={THREAD_DETAILS_PANEL_ICON_CLASS} aria-hidden />
                <span className={THREAD_DETAILS_PANEL_LABEL_CLASS}>Continue in a new thread</span>
              </ThreadDetailsControl>
            </div>
          ) : null}
        </div>
      </ScrollArea>
    </div>
  );
}
