/* oxlint-disable t3code/no-untranslated-copy -- the crew's own tool, English only */
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { useNavigate } from "@tanstack/react-router";
import { UsersIcon } from "lucide-react";

import type { CommandPaletteActionItem } from "../components/CommandPalette.logic";
import { ITEM_ICON_CLASS } from "../components/CommandPalette.logic";
import { useQuietThreadShells } from "../state/entities";
import { buildThreadRouteParams } from "../threadRoutes";
import { useContinueBrief } from "./CrewPage";
import { crewMemberName, useCrewThreads, useCrewWaiting } from "./crewFeed";

/** One palette row per thing waiting on Jags: opens the thread working on it, else starts one. */
export function useCrewPaletteItems(): CommandPaletteActionItem[] {
  const navigate = useNavigate();
  const shells = useQuietThreadShells();
  const waiting = useCrewWaiting();
  const threads = useCrewThreads();
  const continueBrief = useContinueBrief();
  if (!waiting || !threads) return [];
  return waiting.waiting.map((item) => {
    const shell = shells.find((candidate) => threads.threads[candidate.id]?.brief === item.brief);
    return {
      kind: "action",
      value: `crew-waiting:${item.brief}:${item.short}`,
      title: `Waiting on you: ${item.title ?? item.brief}`,
      description: `${crewMemberName(item.owner)} · ${item.short}${shell ? "" : " · starts a thread"}`,
      searchTerms: ["crew", "waiting", item.brief, item.owner, item.kind, item.short],
      icon: <UsersIcon className={ITEM_ICON_CLASS} />,
      run: async () => {
        if (!shell) {
          continueBrief(item.brief);
          return;
        }
        await navigate({
          to: "/$environmentId/$threadId",
          params: buildThreadRouteParams(scopeThreadRef(shell.environmentId, shell.id)),
        });
      },
    };
  });
}
