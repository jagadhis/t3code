import "~/index.css";

import { ProviderDriverKind } from "@t3tools/contracts/providerInstance";
import { mSource } from "gt-react";
import { useRef, useState } from "react";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { render } from "../../../test/render";
import { ComposerCommandMenu, type ComposerCommandItem } from "../chat/ComposerCommandMenu";
import { ComposerCommandMenuLayer } from "../chat/ComposerCommandMenuLayer";
import { ScrollToEndButton } from "../chat/TimelineOverlays";
import { rangerMenuSlash } from "./menuSlash.logic";

const provider = ProviderDriverKind.make("claudeAgent");
const DEPART = Date.UTC(2026, 11, 24);
const USAGE_DE_DEPART: Record<string, { fois: number; dernier: number }> = {
  "j-ship": { fois: 5, dernier: DEPART },
  "j-resume": { fois: 4, dernier: DEPART },
  "j-subagent": { fois: 3, dernier: DEPART },
  "j-review": { fois: 2, dernier: DEPART },
  "j-commit": { fois: 1, dernier: DEPART },
};

const skills = ["j-ship", "j-resume", "j-subagent", "j-review", "j-commit", "docs"];
const commandes = ["model", "clear", "compact", "usage", "doctor", "design-sync"];
const ITEMS: ComposerCommandItem[] = [
  ...commandes.map((name) => ({
    id: `commande:${name}`,
    type: "provider-slash-command" as const,
    provider,
    command: { name },
    label: `/${name}`,
    description: `Description de ${name}`,
  })),
  ...skills.map((name) => ({
    id: `skill:${name}`,
    type: "skill" as const,
    provider,
    skill: { name, path: `/skills/${name}/SKILL.md`, enabled: true, scope: "user" },
    label: `/${name}`,
    description: `Description de ${name}. `.repeat(6),
  })),
];

function Menu({ query, onSelect }: { query: string; onSelect: () => void }) {
  const [ancre, setAncre] = useState<HTMLElement | null>(null);
  const [actif, setActif] = useState<string | null>(null);
  const formulaire = useRef<HTMLFormElement>(null);
  const trouves = ITEMS.filter((item) => item.label.includes(query));
  const groupes = rangerMenuSlash(
    mSource,
    trouves,
    USAGE_DE_DEPART,
    null,
    Date.UTC(2026, 11, 25),
    query,
  );
  return (
    <div className="dark flex h-screen [--chat-composer-drawer-inset:1rem] items-end bg-background p-4 text-foreground">
      <div ref={setAncre} className="h-12 w-full rounded-full border px-6 py-3">
        {/* Sans le focus dans la saisie, le menu garde ses descriptions fermées. */}
        <input autoFocus aria-label="Message" aria-controls="menu" readOnly value={`/${query}`} />
      </div>
      <ComposerCommandMenuLayer anchor={ancre} floating>
        <ComposerCommandMenu
          listId="menu"
          composerFormRef={formulaire}
          items={groupes.flatMap((groupe) => groupe.items)}
          slashGroups={groupes}
          query={query}
          resolvedTheme="dark"
          isLoading={false}
          triggerKind="slash-command"
          activeItemId={actif}
          onHighlightedItemChange={setActif}
          onSelect={onSelect}
          onDismiss={() => {}}
        />
      </ComposerCommandMenuLayer>
    </div>
  );
}

const infobulle = () => document.querySelector('[data-slot="tooltip-popup"]');

it("s'ouvre avec les noms seuls, sans ligne choisie ni description", async () => {
  await using _screen = await render(<Menu query="" onSelect={vi.fn()} />);
  await expect.element(page.getByText("All skills")).toBeVisible();
  await expect.element(page.getByText("Commands", { exact: true })).toBeVisible();
  expect(document.querySelector('[data-slot="command-item"][data-active]')).toBeNull();
  expect(document.body.textContent).not.toContain("Description");
  expect(infobulle()).toBeNull();
});

it("montre la description à droite de la ligne visée, et choisit au clic", async () => {
  const onSelect = vi.fn();
  await page.viewport(900, 620);
  await using _screen = await render(<Menu query="d" onSelect={onSelect} />);
  const ligne = page.getByRole("option", { name: /^docs/ });
  await userEvent.hover(ligne);
  await vi.waitFor(() => expect(infobulle()?.textContent).toContain("Description de docs"));
  await vi.waitFor(() =>
    expect(infobulle()!.getBoundingClientRect().left).toBeGreaterThan(
      ligne.element().getBoundingClientRect().right,
    ),
  );
  await expect.element(page.getByText(/Description de docs/).last()).toBeVisible();
  await userEvent.click(ligne);
  expect(onSelect).toHaveBeenCalledOnce();
});

function Saisie() {
  const [ancre, setAncre] = useState<HTMLElement | null>(null);
  return (
    <div className="flex h-screen items-end [--chat-composer-drawer-inset:1rem]">
      <div ref={setAncre} contentEditable suppressContentEditableWarning className="w-full p-4">
        première ligne
        <br />
        <span data-testid="texte">puis le menu des /mo</span>
      </div>
      <ComposerCommandMenuLayer anchor={ancre} floating query="mo">
        <div data-testid="menu" className="h-20" />
      </ComposerCommandMenuLayer>
    </div>
  );
}

it("se pose juste au-dessus du « / » tapé en plein texte", async () => {
  await page.viewport(900, 620);
  await using _screen = await render(<Saisie />);
  const texte = page.getByTestId("texte").element().firstChild as Text;
  getSelection()!.collapse(texte, texte.length);
  window.dispatchEvent(new Event("resize"));
  const slash = document.createRange();
  slash.setStart(texte, texte.length - 3);
  slash.setEnd(texte, texte.length - 2);
  const cadre = slash.getBoundingClientRect();
  await vi.waitFor(() => {
    const menu = page.getByTestId("menu").element().getBoundingClientRect();
    expect(menu.left).toBeCloseTo(cadre.left - 16, 0);
    expect(menu.bottom).toBeCloseTo(cadre.top - 8, 0);
  });
});

it("affiche sur la flèche le nombre de messages en file, seulement s'il y en a", async () => {
  await using screen = await render(
    <ScrollToEndButton bottom={0} summary={null} enFile={2} onScrollToEnd={vi.fn()} />,
  );
  await expect.element(page.getByText("2", { exact: true })).toBeVisible();
  await screen.rerender(
    <ScrollToEndButton bottom={0} summary={null} enFile={0} onScrollToEnd={vi.fn()} />,
  );
  await expect.element(page.getByText("2", { exact: true })).not.toBeInTheDocument();
});
