import type { ComponentProps, ReactNode } from "react";

import { cn } from "../../lib/utils";

export function ThreadDetailsSection({
  headingId,
  title,
  actions,
  nested = false,
  showHeading = true,
  children,
  ...props
}: Omit<ComponentProps<"section">, "className" | "style" | "title" | "aria-labelledby"> & {
  headingId: string;
  title: string;
  actions?: ReactNode;
  /** J3 : déjà dans une section titrée, donc sans cadre à elle. */
  nested?: boolean;
  showHeading?: boolean;
}) {
  return (
    <section
      {...props}
      aria-labelledby={showHeading ? headingId : undefined}
      aria-label={showHeading ? undefined : title}
      // A row can still render nothing (a fresh draft quiets Git actions), so an empty section collapses.
      // J3 : un cadre discret, son titre, puis les lignes sur un fond un peu plus clair.
      className={cn(
        "has-[>div:last-child:empty]:hidden has-[>div:last-child>div:only-child:empty]:hidden",
        !nested && "mx-1.5 mb-1.5 rounded-xl bg-foreground/[0.035] p-1",
      )}
    >
      <div
        className={cn(
          "flex min-h-7 min-w-0 items-center justify-between gap-2 px-2.5",
          !showHeading && "hidden",
        )}
      >
        <h3
          id={headingId}
          className="min-w-0 truncate text-xs font-medium text-muted-foreground select-none"
        >
          {title}
        </h3>
        {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
      </div>
      <div
        className={
          nested ? undefined : "rounded-lg bg-foreground/[0.05] p-0.5 [&_.rounded-lg]:rounded-md"
        }
      >
        {children}
      </div>
    </section>
  );
}
