import { ProviderDriverKind } from "@t3tools/contracts/providerInstance";
import { mSource } from "gt-react";
import { describe, expect, it } from "vite-plus/test";

import type { ComposerCommandItem } from "../chat/ComposerCommandMenu";
import {
  nextComposerMenuIndex,
  resolveComposerMenuActiveItemId,
} from "../chat/composerMenuHighlight";
import { type GroupeSlash, noterSkill, rangerMenuSlash } from "./menuSlash.logic";

const provider = ProviderDriverKind.make("claudeAgent");
const MAINTENANT = Date.UTC(2026, 11, 25);
const JOUR = 24 * 3600 * 1000;

const skill = (name: string): ComposerCommandItem => ({
  id: `skill:${name}`,
  type: "skill",
  provider,
  skill: { name, path: `/skills/${name}/SKILL.md`, enabled: true, scope: "user" },
  label: `/${name}`,
  description: "",
});
const commande = (name: string): ComposerCommandItem => ({
  id: `commande:${name}`,
  type: "provider-slash-command",
  provider,
  command: { name },
  label: `/${name}`,
  description: "",
});
const labels = (groupes: ReadonlyArray<GroupeSlash>) =>
  groupes.flatMap(({ items }) => items.map((item) => item.label));

const DEPART = Date.UTC(2026, 11, 24);
const USAGE_DE_DEPART: Record<string, { fois: number; dernier: number }> = {
  "j-ship": { fois: 5, dernier: DEPART },
  "j-resume": { fois: 4, dernier: DEPART },
  "j-subagent": { fois: 3, dernier: DEPART },
  "j-review": { fois: 2, dernier: DEPART },
  "j-commit": { fois: 1, dernier: DEPART },
};

const SKILLS = ["anthropic-skills:docx", "j-apex", "j-commit", "j-resume", "j-review", "j-ship"];
const ITEMS = [commande("goal"), commande("compact"), ...[...SKILLS, "j-subagent"].map(skill)];

describe("rangerMenuSlash", () => {
  it("montre les skills les plus utilisés, puis les commandes courantes", () => {
    expect(labels(rangerMenuSlash(mSource, ITEMS, USAGE_DE_DEPART, null, MAINTENANT))).toEqual([
      "/j-ship",
      "/j-resume",
      "/j-subagent",
      "/j-review",
      "All skills",
      "/compact",
      "All commands",
    ]);
  });

  it("range tous les skills, ceux des plug-ins en dernier", () => {
    const tous = labels(rangerMenuSlash(mSource, ITEMS, USAGE_DE_DEPART, "skills", MAINTENANT));
    expect(tous[0]).toBe("All skills");
    expect(tous).toHaveLength(8);
    expect(tous.slice(-2)).toEqual(["/j-apex", "/anthropic-skills:docx"]);
  });

  it("ouvre toutes les commandes sans les skills", () => {
    expect(
      labels(rangerMenuSlash(mSource, ITEMS, USAGE_DE_DEPART, "commandes", MAINTENANT)),
    ).toEqual(["All commands", "/goal", "/compact"]);
  });

  it("reconnaît les skills annoncés comme des commandes avant la lecture du dossier", () => {
    const items = ["goal", "j-ship", "j-resume"].map(commande);
    expect(labels(rangerMenuSlash(mSource, items, USAGE_DE_DEPART, null, MAINTENANT))).toEqual([
      "/j-ship",
      "/j-resume",
      "All commands",
    ]);
  });

  it("fait passer un skill souvent choisi devant un ancien favori", () => {
    let usage = USAGE_DE_DEPART;
    const plusTard = MAINTENANT + 30 * JOUR;
    for (let i = 0; i < 2; i++) usage = noterSkill(usage, "j-apex", plusTard);
    expect(labels(rangerMenuSlash(mSource, ITEMS, usage, null, plusTard))[0]).toBe("/j-apex");
  });

  it("ne montre qu'une fois une commande que J3 et Claude ont tous les deux", () => {
    const items = [commande("model"), commande("model"), commande("goal")];
    expect(labels(rangerMenuSlash(mSource, items, USAGE_DE_DEPART, null, MAINTENANT))).toEqual([
      "/model",
      "All commands",
    ]);
  });

  it("lets a command win a tie on the name over a repository's skill", () => {
    const items = [skill("model"), commande("model")];
    for (const typed of ["mod", "model"]) {
      const first = rangerMenuSlash(mSource, items, {}, null, MAINTENANT, typed)[0]?.items[0];
      expect(first?.type).toBe("provider-slash-command");
    }
  });

  it("n'ajoute aucune entrée quand rien n'est caché", () => {
    expect(
      labels(rangerMenuSlash(mSource, [skill("j-ship")], USAGE_DE_DEPART, null, MAINTENANT)),
    ).toEqual(["/j-ship"]);
  });

  const chercher = (items: ComposerCommandItem[], recherche: string) =>
    rangerMenuSlash(mSource, items, USAGE_DE_DEPART, null, MAINTENANT, recherche);

  it("garde la séparation pendant la frappe, quatre lignes au plus de chaque côté", () => {
    const items = [
      ...["jet", "jobs", "join", "json", "jump"].map(commande),
      ...["j-a", "j-b", "j-ship", "j-c", "j-resume"].map(skill),
    ];
    const groupes = chercher(items, "j");
    expect(groupes.map(({ titre }) => titre)).toEqual(["Skills", "Commands"]);
    expect(labels(groupes)).toEqual([
      "/j-ship",
      "/j-resume",
      "/j-a",
      "/j-b",
      "All matching skills",
      "/jet",
      "/jobs",
      "/join",
      "/json",
      "All matching commands",
    ]);
  });

  it("n'écarte ce que seule la description a trouvé que si un nom correspond", () => {
    const items = [commande("model"), commande("btw"), skill("j-ship")];
    expect(labels(chercher(items, "mo"))).toEqual(["/model"]);
    expect(labels(chercher(items, "annexe"))).toEqual(["/j-ship", "/model", "/btw"]);
  });

  it("place en tête le nom tapé en entier, dans son groupe comme entre les groupes", () => {
    const items = [commande("doctor"), skill("doctor-who"), skill("anthropic-skills:docx")];
    expect(labels(chercher(items, "doctor"))[0]).toBe("/doctor");
    expect(labels(chercher(items, "docx"))[0]).toBe("/anthropic-skills:docx");
  });
});

describe("sélection du menu", () => {
  const items = [{ id: "menu:retour" }, { id: "a" }, { id: "b" }];
  const selection = (selectsFirst: boolean, highlightedItemId: string | null = null) =>
    resolveComposerMenuActiveItemId({
      items,
      highlightedItemId,
      currentSearchKey: "cle",
      highlightedSearchKey: "cle",
      selectsFirst,
    });

  it("ne choisit rien d'avance dans le menu « / »", () => {
    expect(selection(false)).toBeNull();
    expect(selection(false, "b")).toBe("b");
    expect(selection(true)).toBe("menu:retour");
  });

  it("commence à la première entrée, puis boucle", () => {
    expect(nextComposerMenuIndex(items, null, "ArrowDown")).toBe(1);
    expect(nextComposerMenuIndex(items.slice(1), null, "ArrowDown")).toBe(0);
    expect(nextComposerMenuIndex(items, null, "ArrowUp")).toBe(2);
    expect(nextComposerMenuIndex(items, "b", "ArrowDown")).toBe(0);
  });
});
