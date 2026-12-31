import "~/index.css";

import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { render } from "../../../test/render";
import type { CommandPaletteActionItem } from "../CommandPalette.logic";
import { CommandPaletteResults } from "../CommandPaletteResults";
import { Command } from "../ui/command";

const LONG = "Un texte bien trop long pour tenir sur la ligne, même tout seul, à cette largeur";

const ligne = (title: string, description: string): CommandPaletteActionItem => ({
  kind: "action",
  value: title,
  searchTerms: [title],
  title,
  description,
  icon: null,
  run: async () => {},
});

const mesurer = async (title: string, description: string) => {
  const groups = [{ value: "sources", label: "Sources", items: [ligne(title, description)] }];
  await using _screen = await render(
    <div style={{ width: 480 }}>
      <Command items={groups} open inline>
        <CommandPaletteResults
          groups={groups}
          isActionsOnly={false}
          keybindings={[]}
          onExecuteItem={() => {}}
        />
      </Command>
    </div>,
  );
  const coupe = (texte: string) => {
    const element = page.getByText(texte, { exact: true }).element();
    return element.scrollWidth > element.clientWidth;
  };
  await expect.element(page.getByText(title, { exact: true })).toBeVisible();
  return { titre: coupe(title), description: coupe(description) };
};

describe("description d'une ligne de la palette", () => {
  it("prend la place que laisse un titre court", async () => {
    expect(await mesurer("Nouveau projet", "Créer un nouveau dépôt Git à partir d’un nom")).toEqual(
      { titre: false, description: false },
    );
  });

  it("reste entière quand seul le titre déborde", async () => {
    expect(await mesurer(LONG, "atelier")).toEqual({ titre: true, description: false });
  });

  it("partage la ligne quand les deux débordent", async () => {
    expect(await mesurer(LONG, `${LONG}.`)).toEqual({ titre: true, description: true });
  });
});
