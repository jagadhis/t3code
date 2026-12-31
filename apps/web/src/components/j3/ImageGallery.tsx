import { T, useGT } from "gt-react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "~/lib/utils";
import { MiddleTruncate } from "../ui/middle-truncate";

/** Juste au-dessus de l'image : son nom, sa place dans la série, et ses actions à droite. */
export function ImageHeader(props: {
  readonly name: string;
  readonly index: number;
  readonly count: number;
  /** Faux tant que l'image n'a pas sa taille : la ligne n'a pas encore sa place. */
  readonly ready: boolean;
  readonly hidden: boolean;
  readonly children: ReactNode;
}) {
  const gt = useGT();
  return (
    <div
      data-media-chrome=""
      className={cn(
        "absolute bottom-full left-1/2 mb-2 flex w-max min-w-full max-w-[var(--media-width)] -translate-x-1/2 items-center justify-between gap-6",
        // Transparente et non masquée : un bouton qui a le focus le garde d'une image à l'autre.
        !props.ready && "opacity-0",
        props.hidden && "invisible",
      )}
    >
      <p
        aria-hidden="true"
        className="flex min-w-0 items-baseline gap-2 whitespace-nowrap text-white/50 text-xs tabular-nums"
      >
        <span dir="auto" className="truncate font-medium text-sm text-white/90">
          {props.name}
        </span>
        {props.count > 1 ? gt`${{ position: props.index + 1 }} of ${{ count: props.count }}` : null}
      </p>
      <div className="flex shrink-0 items-center gap-1">{props.children}</div>
    </div>
  );
}

/** Flèche ronde au bord de la fenêtre, éteinte au bout de la série. */
export function ImageArrow(props: {
  readonly side: "left" | "right";
  readonly label: string;
  readonly disabled: boolean;
  readonly onClick: () => void;
}) {
  const Icon = props.side === "left" ? ChevronLeftIcon : ChevronRightIcon;
  return (
    <button
      type="button"
      data-media-chrome=""
      aria-label={props.label}
      // Désactivée pour de bon, elle perdrait le focus et les flèches du clavier avec.
      aria-disabled={props.disabled}
      onClick={props.onClick}
      className={cn(
        "absolute top-1/2 z-20 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white/90 outline-none transition-[background-color,opacity] hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-inset aria-disabled:cursor-default aria-disabled:opacity-30",
        props.side === "left" ? "left-0" : "right-0",
      )}
    >
      <Icon aria-hidden="true" className="size-4.5" />
    </button>
  );
}

/** Les noms des images sous la visionneuse : l'image affichée est en clair, un clic y va. */
export function ImageNames(props: {
  readonly names: ReadonlyArray<string>;
  readonly index: number;
  readonly onSelect: (index: number) => void;
}) {
  const gt = useGT();
  const { names, index } = props;
  // Des captures collées portent toutes le même nom : un numéro les distingue mieux.
  const repeated = new Set(names).size < names.length;
  return (
    <div
      data-media-chrome=""
      className="absolute bottom-0 left-1/2 z-20 flex max-w-full -translate-x-1/2 flex-col items-center gap-2"
    >
      <div className="flex max-w-full overflow-x-auto rounded-full bg-white/8 p-0.5 [scrollbar-width:none]">
        {names.map((name, position) => (
          <button
            // oxlint-disable-next-line react/no-array-index-key -- la série ne change pas pendant l'aperçu
            key={position}
            type="button"
            aria-current={position === index}
            ref={
              position === index
                ? (button) => button?.scrollIntoView({ block: "nearest", inline: "center" })
                : undefined
            }
            onClick={() => props.onSelect(position)}
            className={cn(
              "max-w-44 shrink-0 cursor-pointer rounded-full px-3 py-1 text-white/55 text-xs outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-inset",
              position === index && "bg-white/16 text-white",
            )}
          >
            {repeated ? gt`Image ${{ number: position + 1 }}` : <MiddleTruncate value={name} />}
          </button>
        ))}
      </div>
      <p className="hidden text-2xs text-white/45 sm:block">
        <T>← → or swipe to switch · Esc to close</T>
      </p>
    </div>
  );
}
