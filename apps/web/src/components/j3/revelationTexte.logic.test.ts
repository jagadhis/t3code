import { describe, expect, it } from "vite-plus/test";

import { descenteMax, vitesseDEcriture } from "./revelationTexte.logic";
import { rattraper } from "./suiviFluide";

describe("vitesse d'écriture", () => {
  it("étale le texte reçu jusqu'au prochain envoi", () => {
    expect(vitesseDEcriture({ reste: 600, ecartMs: 1_000, termine: false })).toBeCloseTo(500);
  });

  it("borne un envoi très rapproché ou très lointain", () => {
    expect(vitesseDEcriture({ reste: 400, ecartMs: 5, termine: false })).toBe(1_000);
    expect(vitesseDEcriture({ reste: 1_600, ecartMs: 60_000, termine: false })).toBe(1_000);
  });

  it("finit en moins d'une seconde une réponse terminée, sans traîner sur un mot", () => {
    expect(vitesseDEcriture({ reste: 1_800, ecartMs: 3_000, termine: true })).toBe(2_000);
    expect(vitesseDEcriture({ reste: 5, ecartMs: null, termine: true })).toBe(120);
  });
});

it("accélère la descente d'une longue réponse reçue d'un coup", () => {
  expect(descenteMax({ resteHauteur: 100, termine: false })).toBe(260);
  expect(descenteMax({ resteHauteur: 1_600, termine: false })).toBe(1_000);
  expect(descenteMax({ resteHauteur: 1_800, termine: true })).toBe(2_000);
});

describe("rattrapage du bas", () => {
  it("rejoint la cible sans la dépasser, même quand elle recule en route", () => {
    let mouvement = { position: 0, vitesse: 0 };
    let precedente = 0;
    const pas: number[] = [];
    for (let image = 0; image < 90; image += 1) {
      const cible = Math.min(4, 1 + Math.floor(image / 15)) * 24;
      mouvement = rattraper(mouvement, cible, 1 / 60);
      pas.push(mouvement.position - precedente);
      precedente = mouvement.position;
    }
    expect(mouvement.position).toBeCloseTo(96, 0);
    expect(Math.min(...pas)).toBeGreaterThan(-0.05);
    expect(Math.max(...pas)).toBeLessThan(6);
  });
});
