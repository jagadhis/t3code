import { describe, expect, it } from "vite-plus/test";

import {
  attendUneReponse,
  COULEURS_NUAGE,
  couleursDesMachines,
  rangerInbox,
  type SectionInbox,
} from "./affichageSidebar.logic";

describe("couleursDesMachines", () => {
  it("donne une couleur différente à chaque machine, quel que soit l'ordre reçu", () => {
    const couleurs = couleursDesMachines(["b", "a"], {});
    expect(couleurs.get("a")).not.toBe(couleurs.get("b"));
    expect(couleursDesMachines(["a", "b"], {}).get("a")).toBe(couleurs.get("a"));
  });

  it("garde la couleur choisie et ne la redonne pas à une autre machine", () => {
    const choisie = COULEURS_NUAGE[0].valeur;
    const couleurs = couleursDesMachines(["a", "b"], { b: choisie });
    expect(couleurs.get("b")).toBe(choisie);
    expect(couleurs.get("a")).not.toBe(choisie);
  });
});

describe("attendUneReponse", () => {
  const calme = { hasPendingApprovals: false, hasPendingUserInput: false };
  it("compte les accords et les questions, pas les chats calmes", () => {
    expect(attendUneReponse(calme)).toBe(false);
    expect(attendUneReponse({ ...calme, hasPendingApprovals: true })).toBe(true);
    expect(attendUneReponse({ ...calme, hasPendingUserInput: true })).toBe(true);
    expect(attendUneReponse({ ...calme, pendingSubagentRequest: "approval" })).toBe(true);
  });
});

describe("rangerInbox", () => {
  it("place chaque fil dans sa section et garde un groupe entier au plus urgent", () => {
    const fil = (id: string, section: SectionInbox, groupe?: string) => ({
      id,
      section,
      ...(groupe ? { group: { id: groupe } } : {}),
    });
    const rangees = rangerInbox(
      [
        fil("a", "recents"),
        fil("b", "termine"),
        fil("c", "recents", "g"),
        fil("d", "toi", "g"),
        fil("e", "toi"),
      ],
      ({ section }) => section,
    );
    expect(rangees.map(({ id, fils }) => [id, fils.map((f) => f.id)])).toEqual([
      ["toi", ["c", "d", "e"]],
      ["termine", ["b"]],
      ["recents", ["a"]],
    ]);
  });
});
