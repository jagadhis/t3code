/* oxlint-disable t3code/no-untranslated-copy -- the crew's own tool, English only */
import { useEffect, useState } from "react";

import ChatMarkdown from "../components/ChatMarkdown";
import { Button } from "../components/ui/button";
import {
  Dialog,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  DialogDescription,
} from "../components/ui/dialog";
import { fetchCrewBrief, type CrewBriefDocument } from "./crewFeed";

const FRONTMATTER = /^---\n([\s\S]*?)\n---\n?/;

/** Reads a brief in a dialog: rendered Markdown by default, the source (with its frontmatter) on the other tab. */
export function BriefDialog({
  brief,
  title,
  open,
  onOpenChange,
}: {
  brief: string;
  title: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [loaded, setLoaded] = useState<{ brief: string; doc: CrewBriefDocument | null } | null>(
    null,
  );
  const [view, setView] = useState<"preview" | "source">("preview");
  const doc = loaded !== null && loaded.brief === brief ? loaded.doc : undefined;

  // Reads the brief from the local feed each time the dialog opens, so it is never stale.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- loads the brief text from the local feed while the dialog is open; a late answer after close is ignored
  useEffect(() => {
    if (!open) return;
    let live = true;
    void fetchCrewBrief(brief).then((next) => {
      if (live) setLoaded({ brief, doc: next });
    });
    return () => {
      live = false;
    };
  }, [open, brief]);

  const body = doc ? doc.markdown.replace(FRONTMATTER, "") : "";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title ?? brief}</DialogTitle>
          <DialogDescription>{doc?.path ?? brief}</DialogDescription>
          <div className="mt-2 flex gap-1">
            <span className="flex shrink-0 gap-1">
              <Button
                size="compact"
                variant={view === "preview" ? "default" : "outline"}
                onClick={() => setView("preview")}
              >
                Preview
              </Button>
              <Button
                size="compact"
                variant={view === "source" ? "default" : "outline"}
                onClick={() => setView("source")}
              >
                Source
              </Button>
            </span>
          </div>
        </DialogHeader>
        <DialogPanel>
          {doc === undefined ? (
            <p className="text-sm text-muted-foreground">Loading the brief…</p>
          ) : doc === null ? (
            <p className="text-sm text-muted-foreground">
              The brief could not be read. Is the crew feed running?
            </p>
          ) : view === "preview" ? (
            <ChatMarkdown text={body} cwd={undefined} />
          ) : (
            <pre className="whitespace-pre-wrap text-xs">{doc.markdown}</pre>
          )}
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
