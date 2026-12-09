import { T, Var } from "gt-react";

import { SharedTooltipTrigger } from "../components/ui/shared-tooltip";
import { crewMemberName, type CrewThreadAssignment } from "./crewFeed";

export function CrewChip({ assignment }: { assignment: CrewThreadAssignment }) {
  const name = crewMemberName(assignment.member);
  const label = (
    <span className="flex max-w-80 flex-col gap-0.5">
      {assignment.brief ? <span className="font-medium">{assignment.brief}</span> : null}
      {assignment.title ? <span>{assignment.title}</span> : null}
      {assignment.next ? (
        <span className="text-muted-foreground">
          <T>
            Next: <Var>{assignment.next}</Var>
          </T>
        </span>
      ) : null}
      {!assignment.brief && !assignment.title && !assignment.next ? (
        <span>
          <T>
            <Var>{name}</Var> has no brief on this thread
          </T>
        </span>
      ) : null}
    </span>
  );
  return (
    <SharedTooltipTrigger
      render={<span className="min-w-0 shrink truncate text-secondary-label text-xs" />}
      label={label}
    >
      {name}
      {assignment.stage ? ` · ${assignment.stage}` : null}
    </SharedTooltipTrigger>
  );
}
