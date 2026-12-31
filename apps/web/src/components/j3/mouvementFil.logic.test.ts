import { describe, expect, it } from "vite-plus/test";

import { deplacementVisible, lignesArrivees } from "./mouvementFil.logic";

describe("deplacementVisible", () => {
  it("ignore un défilement seul", () => {
    expect(deplacementVisible({ contenu: 0, defilement: 120, contenuRetreci: false })).toBe(0);
  });

  it("suit une ligne poussée par une autre", () => {
    expect(deplacementVisible({ contenu: 28, defilement: 0, contenuRetreci: false })).toBe(28);
  });

  it("annule un déplacement que la liste a déjà compensé", () => {
    expect(deplacementVisible({ contenu: 28, defilement: 28, contenuRetreci: false })).toBe(0);
  });

  it("voit le recul imposé par un contenu qui raccourcit", () => {
    expect(deplacementVisible({ contenu: 0, defilement: -109, contenuRetreci: true })).toBe(109);
  });
});

describe("lignesArrivees", () => {
  it("n'anime pas une conversation qu'on ouvre", () => {
    expect(lignesArrivees(new Set(), ["a", "b"], false)).toEqual([]);
  });

  it("anime le premier message d'une conversation", () => {
    expect(lignesArrivees(new Set(), ["a"], true)).toEqual(["a"]);
  });

  it("anime les lignes ajoutées en direct, pas l'historique chargé au-dessus", () => {
    expect(lignesArrivees(new Set(["b", "c"]), ["a", "b", "x", "c", "d"], false)).toEqual([
      "x",
      "d",
    ]);
  });
});
