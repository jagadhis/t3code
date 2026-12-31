import { describe, expect, it } from "vite-plus/test";

import {
  DELAI_REFLEXION_MS,
  DUREE_MIN_MS,
  suivreActivite,
  type ActiviteRecue,
} from "./activiteLisible.logic";

const recue = (
  cle: string,
  delaiPasse: boolean,
  options: Partial<ActiviteRecue<string>> = {},
): ActiviteRecue<string> => ({
  fil: "fil",
  portee: "groupe",
  cle,
  contenu: cle,
  reflexion: false,
  debutDeTour: false,
  delaiPasse,
  ...options,
});
const reflexion = (delaiPasse: boolean, options: Partial<ActiviteRecue<string>> = {}) =>
  recue("reflexion", delaiPasse, { reflexion: true, portee: "aucun", ...options });
const debut = suivreActivite(null, recue("lire", false), () => 0);

describe("suivreActivite", () => {
  it("garde l'outil affiché tant que sa seconde n'est pas passée", () => {
    expect(debut.jusqua).toBe(DUREE_MIN_MS);
    expect(suivreActivite(debut, recue("chercher", false), () => 200)).toBe(debut);
  });

  it("passe directement au plus récent, avec le précédent à faire sortir", () => {
    const suivante = suivreActivite(debut, recue("modifier", true), () => 1_000);
    expect(suivante).toMatchObject({ cle: "modifier", precedente: { cle: "lire" }, jusqua: 2_000 });
    expect(suivreActivite(suivante, recue("modifier", true), () => 2_000).precedente).toBeNull();
  });

  it("met à jour le texte du même outil sans le relancer", () => {
    const fini = { ...recue("lire", false), contenu: "lu" };
    const apres = suivreActivite(debut, fini, () => 200);
    expect(apres).toEqual({ ...debut, contenu: "lu" });
    expect(suivreActivite(apres, fini, () => 300)).toBe(apres);
  });

  it("garde un outil terminé tant que la réflexion qui suit n'a pas duré une seconde", () => {
    const apres = (delaiPasse: boolean) => reflexion(delaiPasse, { portee: "groupe" });
    const sursis = suivreActivite(debut, apres(true), () => 5_000);
    expect(sursis).toMatchObject({ cle: "lire", jusqua: 5_000 + DELAI_REFLEXION_MS });
    expect(suivreActivite(sursis, apres(false), () => 5_500)).toBe(sursis);
    expect(suivreActivite(sursis, apres(true), () => 6_000).cle).toBe("reflexion");
  });

  it("n'attend pas la fin de ce sursis quand un autre outil arrive", () => {
    const sursis = suivreActivite(debut, reflexion(true, { portee: "groupe" }), () => 5_000);
    const libre = suivreActivite(sursis, recue("chercher", false), () => 5_200);
    expect(libre).toMatchObject({ cle: "lire", jusqua: DUREE_MIN_MS });
    expect(suivreActivite(libre, recue("chercher", true), () => 5_200).cle).toBe("chercher");
  });

  it("libère la place d'un outil passé dans l'historique", () => {
    const autre = suivreActivite(debut, recue("chercher", false, { portee: "autre" }), () => 200);
    expect(autre.cle).toBe("chercher");
  });

  it("n'affiche une réflexion entre deux outils que si elle dure", () => {
    const attente = suivreActivite(debut, reflexion(false), () => 200);
    expect(attente).toMatchObject({ contenu: null, jusqua: 200 + DELAI_REFLEXION_MS });
    expect(suivreActivite(attente, reflexion(false), () => 400)).toBe(attente);
    expect(suivreActivite(attente, recue("chercher", false), () => 400).cle).toBe("chercher");
    expect(suivreActivite(attente, reflexion(true), () => 1_200).cle).toBe("reflexion");
  });

  it("montre la réflexion tout de suite au début d'un tour, puis la garde une seconde", () => {
    const premiere = suivreActivite(null, reflexion(false, { debutDeTour: true }), () => 0);
    expect(premiere.cle).toBe("reflexion");
    expect(suivreActivite(premiere, recue("lire", false), () => 200)).toBe(premiere);
    expect(suivreActivite(premiere, recue("lire", true), () => 1_000).cle).toBe("lire");
  });

  it("repart de zéro dans un autre fil", () => {
    const autre = suivreActivite(debut, recue("chercher", false, { fil: "autre" }), () => 200);
    expect(autre).toMatchObject({ cle: "chercher", precedente: null });
  });
});
