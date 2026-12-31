import "~/index.css";

import { ChevronDownIcon, CpuIcon } from "lucide-react";
import { expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { render } from "../../../test/render";
import { ThreadDetailsControl } from "../chat/ThreadDetailsControl";
import { ThreadDetailsContext, UsageRow } from "../chat/ThreadDetailsUsage";
import {
  THREAD_DETAILS_PANEL_CHEVRON_CLASS,
  THREAD_DETAILS_PANEL_ICON_CLASS,
  THREAD_DETAILS_PANEL_NESTED_CLASS,
} from "../chat/threadDetailsPanelStyles";

const contexte = (usedTokens: number) => (
  <ThreadDetailsContext
    usage={
      { usedTokens, maxTokens: 400_000 } as Parameters<typeof ThreadDetailsContext>[0]["usage"]
    }
  />
);

it("étend le détail déplié du bord de l'icône à celui du chevron", async () => {
  await using _screen = await render(
    <div className="dark bg-background p-2" style={{ width: 280 }}>
      {contexte(73_000)}
      <ThreadDetailsControl>
        <CpuIcon data-testid="icone" className={THREAD_DETAILS_PANEL_ICON_CLASS} />
        <span>Titre</span>
        <ChevronDownIcon
          data-testid="chevron"
          className={`${THREAD_DETAILS_PANEL_CHEVRON_CLASS} ms-auto`}
        />
      </ThreadDetailsControl>
      <div className={`${THREAD_DETAILS_PANEL_NESTED_CLASS} text-xs`}>
        <UsageRow stacked muted label="Processeur" fill={98} tone={null} value="98%" tooltip="" />
        <UsageRow
          stacked
          muted
          label="Mémoire"
          fill={62}
          tone={null}
          value="15,0 GB / 24,0 GB"
          tooltip=""
        />
      </div>
    </div>,
  );
  const rect = (texte: string) =>
    page.getByText(texte, { exact: true }).element().getBoundingClientRect();
  const icone = page.getByTestId("icone").element().getBoundingClientRect();
  const chevron = page.getByTestId("chevron").element().getBoundingClientRect();
  for (const libelle of ["Processeur", "Mémoire"]) {
    expect(rect(libelle).left).toBeCloseTo(icone.left, 0);
  }
  expect(rect("98%").right).toBeCloseTo(chevron.right, 0);
  expect(rect("15,0 GB / 24,0 GB").right).toBeCloseTo(chevron.right, 0);
});

it("remplit l'anneau du contexte, bleu puis jaune puis rouge", async () => {
  for (const [tokens, rempli, classe] of [
    [100_000, "25 100", "text-info-foreground"],
    [330_000, "83 100", "text-warning"],
    [380_000, "95 100", "text-error"],
  ] as const) {
    await using _screen = await render(contexte(tokens));
    const anneau = document.querySelector("[data-context-ring]")!;
    expect(anneau.getAttribute("stroke-dasharray")).toBe(rempli);
    expect(anneau.closest("svg")!.classList).toContain(classe);
  }
});
