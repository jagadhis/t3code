import { describe, expect, it } from "vite-plus/test";

import { animerFil, type EtatFil } from "./mouvementFil";

function ligne(id: string, haut: number) {
  const boite = document.createElement("div");
  boite.style.cssText = `position:absolute;left:0;right:0;contain:paint;top:${haut}px`;
  const contenu = document.createElement("div");
  contenu.dataset.timelineRowId = id;
  contenu.style.height = "30px";
  contenu.textContent = id;
  boite.append(contenu);
  return boite;
}

function monter(etat: () => EtatFil) {
  const hote = document.createElement("div");
  hote.style.cssText = "position:relative;width:400px;height:300px";
  const defilant = document.createElement("div");
  defilant.style.cssText = "position:relative;height:300px;overflow:auto";
  hote.append(defilant);
  document.body.append(hote);
  const premiere = ligne("a", 0);
  const seconde = ligne("b", 30);
  defilant.append(premiere, seconde);
  const { arreter } = animerFil(defilant, etat);
  return {
    hote,
    defilant,
    premiere,
    seconde,
    [Symbol.dispose]: () => {
      arreter();
      hote.remove();
    },
  };
}

const animations = (element: Element) => element.getAnimations().map((animation) => animation.id);
const apresRendu = () => new Promise<void>((resolve) => queueMicrotask(resolve));

describe("animerFil", () => {
  it("fait entrer une ligne nouvelle et glisser celle qu'elle pousse", async () => {
    const arrivees = new Map([["x", Number.POSITIVE_INFINITY]]);
    using fil = monter(() => ({ anime: true, ids: new Set(["a", "x", "b"]), arrivees }));

    const nouvelle = ligne("x", 30);
    fil.defilant.append(nouvelle);
    fil.seconde.style.top = "60px";
    await apresRendu();

    expect(animations(nouvelle)).toContain("fil-entre");
    expect(animations(fil.seconde)).toEqual(["fil-glisse"]);
    expect(animations(fil.premiere)).toEqual([]);
    // Avant la première image, la ligne poussée est encore à sa place.
    const haut = fil.seconde.getBoundingClientRect().top - fil.defilant.getBoundingClientRect().top;
    expect(Math.round(haut)).toBe(30);
  });

  it("efface une ligne retirée au lieu de la faire disparaître", async () => {
    using fil = monter(() => ({ anime: true, ids: new Set(["b"]), arrivees: new Map() }));

    fil.premiere.remove();
    await apresRendu();
    expect(fil.hote.querySelectorAll("[data-fil-fantome]")).toHaveLength(1);

    await expect.poll(() => fil.hote.querySelectorAll("[data-fil-fantome]").length).toBe(0);
  });

  it("garde une pensée à l'écran quand elle devient une ligne à elle", async () => {
    const arrivees = new Map([["p", Number.POSITIVE_INFINITY]]);
    using fil = monter(() => ({ anime: true, ids: new Set(["a", "b", "p"]), arrivees }));
    const enCours = fil.seconde.querySelector<HTMLElement>("[data-timeline-row-id]")!;
    const pensee = document.createElement("div");
    pensee.dataset.mouvement = "pensee";
    pensee.dataset.mouvementContenu = "p";
    pensee.textContent = "pensée";
    enCours.replaceChildren(pensee);
    await apresRendu();
    for (const animation of pensee.getAnimations()) animation.finish();

    const sienne = ligne("p", 30);
    pensee.remove();
    fil.defilant.append(sienne);
    fil.seconde.style.top = "60px";
    await apresRendu();

    expect(animations(sienne)).toEqual([]);
    expect(fil.hote.querySelectorAll("[data-fil-fantome]")).toHaveLength(0);
  });

  it("échange deux libellés en fondu quand la ligne en cours change de nature", async () => {
    using fil = monter(() => ({ anime: true, ids: new Set(["a", "b"]), arrivees: new Map() }));
    const enCours = fil.seconde.querySelector<HTMLElement>("[data-timeline-row-id]")!;
    const bloc = (contenu: string) => {
      const element = document.createElement("div");
      element.dataset.mouvement = "outil";
      element.dataset.mouvementContenu = contenu;
      element.textContent = contenu;
      return element;
    };
    const lecture = bloc("lire");
    enCours.replaceChildren(lecture);
    await apresRendu();
    for (const animation of lecture.getAnimations()) animation.finish();

    const suivant = bloc("chercher");
    enCours.replaceChildren(suivant);
    await apresRendu();

    expect(getComputedStyle(suivant).opacity).toBe("0");
    expect(fil.hote.querySelectorAll("[data-fil-fantome]")).toHaveLength(1);
  });

  it("absorbe le recalage de la liste quand le tour se replie, jamais la molette", async () => {
    using fil = monter(() => ({ anime: true, ids: new Set(["b"]), arrivees: new Map() }));
    fil.defilant.append(ligne("fin", 900));
    await apresRendu();
    const defiler = (haut: number) =>
      new Promise((resolve) => {
        fil.defilant.addEventListener("scroll", resolve, { once: true });
        fil.defilant.scrollTop = haut;
      });

    fil.premiere.remove();
    await apresRendu();
    await defiler(40);
    expect(animations(fil.seconde)).toEqual(["fil-glisse"]);

    for (const animation of fil.seconde.getAnimations()) animation.finish();
    window.dispatchEvent(new WheelEvent("wheel"));
    await defiler(0);
    expect(animations(fil.seconde)).toEqual([]);
  });

  it("ne touche à rien hors d'un tour", async () => {
    using fil = monter(() => ({
      anime: false,
      ids: new Set(["a", "x", "b"]),
      arrivees: new Map([["x", Number.POSITIVE_INFINITY]]),
    }));

    const nouvelle = ligne("x", 30);
    fil.defilant.append(nouvelle);
    fil.seconde.style.top = "60px";
    await apresRendu();

    expect(animations(nouvelle)).toEqual([]);
    expect(animations(fil.seconde)).toEqual([]);
  });
});
