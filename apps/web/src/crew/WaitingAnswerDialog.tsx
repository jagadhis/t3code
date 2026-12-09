/* oxlint-disable t3code/no-untranslated-copy -- the crew's own tool, English only */
import { useState } from "react";

import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { toastManager } from "../components/ui/toast";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../components/ui/dialog";
import { postWaitingAction, type CrewWaitingItem } from "./crewFeed";

/** Shows a waiting item in full and records Jags's answer: per decision card accept or answer differently, else a free answer. */
export function WaitingAnswerDialog({
  item,
  open,
  onOpenChange,
  onRecorded,
}: {
  item: CrewWaitingItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRecorded: (remaining: number) => void;
}) {
  const [answered, setAnswered] = useState<ReadonlyArray<string>>([]);
  const allDecisions = item.decisions ?? [];
  const decisions = allDecisions.filter((entry) => !answered.includes(entry.question));
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState<string | null>(null);
  const [said, setSaid] = useState("");

  const send = async (
    action: "done" | "answer" | "park",
    body: { said: string; question?: string },
  ) => {
    setBusy(true);
    const error = await postWaitingAction(action, { brief: item.brief, ...body });
    setBusy(false);
    if (error) {
      toastManager.add({ type: "error", title: "Could not record that", description: error });
      return;
    }
    toastManager.add({ type: "success", title: `Recorded on ${item.brief}` });
    setCustom(null);
    setSaid("");
    const left = body.question ? decisions.length - 1 : 0;
    if (body.question) setAnswered([...answered, body.question]);
    if (left <= 0) onOpenChange(false);
    onRecorded(left);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{item.title ?? item.brief}</DialogTitle>
          <DialogDescription>
            {item.kind} · {item.owner} · waiting {item.ageDays} d · {item.brief}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <div className="flex flex-col gap-4">
            <p className="whitespace-pre-wrap text-sm text-foreground">{item.action}</p>
            {allDecisions.length > 1 ? (
              <p className="text-xs text-muted-foreground">
                {decisions.length} of {allDecisions.length} decisions still open. Each answer is
                recorded as you give it; the item leaves your list after the last one.
              </p>
            ) : null}
            {decisions.map((decision) => (
              <div
                key={decision.question}
                className="flex flex-col gap-2 rounded-lg border border-border p-3"
              >
                <p className="whitespace-pre-wrap text-sm font-medium text-foreground">
                  {decision.question}
                </p>
                {decision.recommendation ? (
                  <p className="whitespace-pre-wrap text-xs text-secondary-label">
                    Recommended: {decision.recommendation}
                    {decision.reason ? ` Because ${decision.reason}` : ""}
                  </p>
                ) : null}
                {decision.onlyJags ? (
                  <p className="text-xs text-warning">Only you can decide this.</p>
                ) : null}
                <div className="flex flex-wrap gap-1.5">
                  {decision.recommendation ? (
                    <Button
                      size="compact"
                      disabled={busy}
                      onClick={() =>
                        void send("done", {
                          said: `Accepted the recommendation: ${decision.recommendation}`,
                          question: decision.question,
                        })
                      }
                    >
                      Accept recommendation
                    </Button>
                  ) : null}
                  <Button
                    size="compact"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      setCustom(custom === decision.question ? null : decision.question)
                    }
                  >
                    Answer differently
                  </Button>
                </div>
                {custom === decision.question ? (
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
                        onClick={() => void send("done", { said, question: decision.question })}
                      >
                        Send answer
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            ))}
            {allDecisions.length === 0 ? (
              <div className="flex flex-col gap-1.5">
                <Textarea value={said} onChange={(event) => setSaid(event.target.value)} rows={4} />
                <div className="flex gap-1.5">
                  <Button
                    size="compact"
                    disabled={busy || said.trim() === ""}
                    onClick={() => void send("answer", { said })}
                  >
                    Send answer
                  </Button>
                  <Button
                    size="compact"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void send("done", { said: "Done." })}
                  >
                    Mark done
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </DialogPanel>
        <DialogFooter>
          <Button
            size="compact"
            variant="outline"
            disabled={busy}
            onClick={() => void send("park", { said: "Parked from the Crew dialog." })}
          >
            Park
          </Button>
          <Button size="compact" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
