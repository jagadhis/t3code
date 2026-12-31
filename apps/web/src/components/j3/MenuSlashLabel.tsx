import { useState } from "react";

import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";

/** Une ligne du menu « / » : le nom seul, sa description à côté quand on s'y arrête. */
export function MenuSlashLabel({
  name,
  query,
  description,
  showsDescription,
}: {
  readonly name: string;
  readonly query: string;
  readonly description: string;
  readonly showsDescription: boolean;
}) {
  const [label, setLabel] = useState<HTMLElement | null>(null);
  const start = query ? name.toLowerCase().indexOf(query.toLowerCase()) : -1;
  const end = start + query.length;
  return (
    <Tooltip open={showsDescription && description !== ""}>
      <TooltipTrigger
        tabIndex={-1}
        render={
          <span ref={setLabel} className="min-w-0 flex-1 truncate text-left font-sans text-xs" />
        }
      >
        {start === -1 ? (
          name
        ) : (
          <>
            {name.slice(0, start)}
            <b className="font-semibold">{name.slice(start, end)}</b>
            {name.slice(end)}
          </>
        )}
      </TooltipTrigger>
      <TooltipPopup
        side="right"
        align="start"
        sideOffset={12}
        instantPosition
        anchor={label?.closest('[data-slot="command-item"]') ?? label}
      >
        {description}
      </TooltipPopup>
    </Tooltip>
  );
}
