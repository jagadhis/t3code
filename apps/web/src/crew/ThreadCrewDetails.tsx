/* oxlint-disable t3code/no-untranslated-copy -- the crew's own tool, English only */
import { useEffect, useState } from "react";

import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { toastManager } from "../components/ui/toast";
import { readLocalApi } from "../localApi";
import { prLabel } from "./CrewChip";
import {
  crewMemberName,
  fetchCrewBrief,
  postWaitingAction,
  useCrewThreadAssignment,
  type CrewBriefDocument,
} from "./crewFeed";

/** What the crew knows about this thread: its member, brief, what waits on Jags, PRs and the latest updates. */
export function ThreadCrewDetails({ threadId }: { threadId: string }) {
  const assignment = useCrewThreadAssignment(threadId);
  const brief = assignment?.brief ?? null;
  const [loaded, setLoaded] = useState<{ brief: string; doc: CrewBriefDocument | null } | null>(
    null,
  );
  const doc = loaded !== null && loaded.brief === brief ? loaded.doc : null;
  const [answering, setAnswering] = useState(false);
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  const [openUpdate, setOpenUpdate] = useState<string | null>(null);

  // Loads the brief's recent updates from the local feed while this thread's panel is mounted.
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

  return (
    <div className="flex flex-col gap-2 px-2.5 text-xs">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-foreground">
          {crewMemberName(assignment.member)}
          {assignment.stage ? ` · ${assignment.stage}` : ""}
        </span>
        {assignment.title ? <span className="text-secondary-label">{assignment.title}</span> : null}
        {brief ? <span className="text-muted-foreground">{brief}</span> : null}
      </div>
      {assignment.waiting ? (
        <div className="flex flex-col gap-1.5 rounded-md border border-warning/40 bg-warning/5 p-2">
          <span className="text-foreground">Waiting on you: {assignment.waiting}</span>
          <div className="flex flex-wrap gap-1.5">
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
              <Textarea value={said} onChange={(event) => setSaid(event.target.value)} rows={3} />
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
          <span className="text-muted-foreground">Next</span>
          <span className="text-secondary-label">{assignment.next}</span>
        </div>
      ) : null}
      {(assignment.prs ?? []).length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {(assignment.prs ?? []).map((pr) => (
            <button
              key={pr.ref}
              type="button"
              className={`rounded border border-border px-1.5 py-0.5 hover:bg-accent ${pr.checks === "failing" ? "text-destructive" : "text-secondary-label"}`}
              onClick={() => void readLocalApi()?.shell.openExternal(pr.url)}
            >
              {pr.ref} · {prLabel(pr)}
            </button>
          ))}
        </div>
      ) : null}
      {doc?.updates && doc.updates.length > 0 ? (
        <div className="flex flex-col gap-1">
          <span className="text-muted-foreground">Latest updates</span>
          {doc.updates.slice(0, 3).map((update) => (
            <button
              key={update.file}
              type="button"
              className="flex flex-col gap-0.5 rounded-md px-1.5 py-1 text-left hover:bg-accent"
              onClick={() => setOpenUpdate(openUpdate === update.file ? null : update.file)}
            >
              <span className="truncate text-foreground">{update.title}</span>
              <span className="text-muted-foreground">
                {update.date}
                {update.by ? ` · ${crewMemberName(update.by)}` : ""}
              </span>
              {openUpdate === update.file && update.outcome ? (
                <span className="whitespace-pre-wrap text-secondary-label">{update.outcome}</span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
