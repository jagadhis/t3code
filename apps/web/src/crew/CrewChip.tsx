import { T, Var } from "gt-react";

import { SharedTooltipTrigger } from "../components/ui/shared-tooltip";
import { crewMemberName, type CrewPr, type CrewThreadAssignment } from "./crewFeed";

const checksGlyph = (pr: CrewPr) =>
  pr.checks === "passing"
    ? "✓"
    : pr.checks === "failing"
      ? "✗"
      : pr.checks === "pending"
        ? "…"
        : "";

export const prLabel = (pr: CrewPr) =>
  `#${pr.ref.split("#")[1]}${checksGlyph(pr) ? ` ${checksGlyph(pr)}` : ""}${pr.review === "approved" ? " approved" : pr.review === "changes_requested" ? " changes requested" : ""}`;

export function CrewChip({ assignment }: { assignment: CrewThreadAssignment }) {
  const name = crewMemberName(assignment.member);
  const prs = assignment.prs ?? [];
  const failing = prs.some((pr) => pr.checks === "failing");
  const label = (
    <span className="flex max-w-80 flex-col gap-0.5">
      {assignment.waiting ? (
        <span className="font-medium text-warning">
          <T>
            Waiting on you: <Var>{assignment.waiting}</Var>
          </T>
        </span>
      ) : null}
      {assignment.brief ? <span className="font-medium">{assignment.brief}</span> : null}
      {assignment.title ? <span>{assignment.title}</span> : null}
      {assignment.next ? (
        <span className="text-muted-foreground">
          <T>
            Next: <Var>{assignment.next}</Var>
          </T>
        </span>
      ) : null}
      {prs.map((pr) => (
        <span key={pr.ref} className="text-muted-foreground">
          {pr.ref} · {prLabel(pr)}
        </span>
      ))}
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
      {prs[0] ? (
        <span className={failing ? "text-destructive" : undefined}> · {prLabel(prs[0])}</span>
      ) : null}
      {assignment.waiting ? <span className="text-warning"> ●</span> : null}
    </SharedTooltipTrigger>
  );
}
