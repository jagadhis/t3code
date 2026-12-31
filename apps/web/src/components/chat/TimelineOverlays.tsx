import { T } from "gt-react";
import { ArrowDownIcon, PaperclipIcon } from "lucide-react";

import { Button } from "../ui/button";

export function WorkspaceFileDropOverlay() {
  return (
    <div
      className="pointer-events-none absolute inset-2 z-40 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary/60 bg-primary/[0.035]"
      data-chat-workspace-drop-overlay="true"
    >
      <div
        role="status"
        className="flex items-center gap-2 rounded-full border border-primary/25 bg-background/95 px-4 py-2.5 text-sm font-medium text-foreground shadow-lg"
      >
        <PaperclipIcon className="size-4 text-primary" aria-hidden="true" />
        <T>Drop files to attach</T>
      </div>
    </div>
  );
}

/**
 * Sits `bottom` pixels up, clear of the composer and its attached banners. The summary names
 * what waits at the end of the timeline, which is out of view while it shows.
 */
export function ScrollToEndButton(props: {
  readonly bottom: number;
  readonly enCours?: boolean;
  readonly enFile?: number;
  readonly summary: string | null;
  readonly onScrollToEnd: () => void;
}) {
  return (
    <div
      data-en-cours={props.enCours ? "" : undefined}
      className="chat-scroll-to-bottom fleche-bas pointer-events-none absolute z-30 flex select-none justify-center py-1.5"
      style={{ bottom: props.bottom }}
    >
      <Button
        data-scroll-to-end="true"
        onPointerDown={(event) => event.preventDefault()}
        onClick={props.onScrollToEnd}
        className="pointer-events-auto"
        size="icon-lg"
        variant="glass"
      >
        {props.enCours ? (
          <span aria-hidden className="fleche-bas-points">
            <span />
            <span />
            <span />
          </span>
        ) : (
          <ArrowDownIcon className="size-4.5" strokeWidth={1.75} />
        )}
        {props.enFile ? (
          <span
            aria-hidden
            className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground px-1 font-medium text-3xs text-background tabular-nums"
          >
            {props.enFile}
          </span>
        ) : null}
        <span className="sr-only">
          <T>Scroll to end</T>
          {props.summary === null ? null : <> · {props.summary}</>}
        </span>
      </Button>
    </div>
  );
}
