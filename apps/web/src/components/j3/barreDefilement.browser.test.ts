import { expect, it, vi } from "vite-plus/test";

import { relierBarre } from "./barreDefilement";

function monter() {
  const hote = document.createElement("div");
  hote.style.cssText = "position:relative;width:200px;height:200px";
  const defilant = document.createElement("div");
  defilant.style.cssText = "height:160px;margin-top:40px;overflow:auto";
  const contenu = document.createElement("div");
  contenu.style.height = "640px";
  defilant.append(contenu);
  const piste = document.createElement("div");
  piste.style.cssText = "position:absolute;top:0;right:0;bottom:0;width:10px";
  const curseur = document.createElement("div");
  piste.append(curseur);
  hote.append(defilant, piste);
  document.body.append(hote);
  const onSaisie = vi.fn();
  const delier = relierBarre({ defilant, piste, curseur, onSaisie });
  return {
    defilant,
    contenu,
    piste,
    curseur,
    onSaisie,
    [Symbol.dispose]: () => {
      delier();
      hote.remove();
    },
  };
}

it("touche les deux bords de la carte, en haut comme en bas", async () => {
  using barre = monter();
  const { defilant, piste, curseur } = barre;
  const bord = piste.getBoundingClientRect();
  expect(curseur.getBoundingClientRect().top).toBe(bord.top);

  defilant.scrollTop = defilant.scrollHeight;
  await expect.poll(() => curseur.getBoundingClientRect().bottom).toBeCloseTo(bord.bottom, 0);
});

it("disparaît quand tout tient à l'écran", async () => {
  using barre = monter();
  barre.contenu.style.height = "50px";
  await expect.poll(() => barre.piste.hidden).toBe(true);
});

it("défile quand on tire le curseur", () => {
  using barre = monter();
  const { defilant, piste, curseur, onSaisie } = barre;
  piste.setPointerCapture = () => {};
  const { top } = curseur.getBoundingClientRect();
  const pointeur = (type: string, clientY: number) =>
    piste.dispatchEvent(new PointerEvent(type, { clientY, pointerId: 1 }));

  pointeur("pointerdown", top + 10);
  expect(defilant.scrollTop).toBe(0);
  pointeur("pointermove", top + 85);
  expect(defilant.scrollTop).toBe(240);
  expect(onSaisie).toHaveBeenCalledOnce();
});
