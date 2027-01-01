import "~/index.css";

import { describe, expect, it } from "vite-plus/test";

import { BackgroundWorkStatus } from "../chat/AgentElapsed";
import { render } from "../../../test/render";
import { animerFil, type EtatFil } from "./mouvementFil";

const PHRASE = "Une phrase assez longue pour tenir sur plusieurs lignes de la conversation. ";

function monter(etat: EtatFil) {
  const hote = document.createElement("div");
  hote.innerHTML = `<div class="fil" style="height:200px;width:320px;overflow-y:auto">
    <div data-timeline-row-id="q" data-message-role="user"><p style="height:150px">Question</p></div></div>`;
  document.body.append(hote);
  const defilant = hote.querySelector<HTMLElement>(".fil")!;
  const { arreter } = animerFil(defilant, () => etat);
  return {
    defilant,
    repondre(texte: string, enCours = true) {
      const ligne = document.createElement("div");
      ligne.dataset.timelineRowId = "r";
      ligne.dataset.messageRole = "assistant";
      const corps = document.createElement("div");
      corps.className = "chat-markdown";
      if (enCours) corps.dataset.streaming = "";
      const paragraphe = document.createElement("p");
      paragraphe.textContent = texte;
      corps.append(paragraphe);
      ligne.append(corps);
      defilant.append(ligne);
      return corps;
    },
    [Symbol.dispose]: () => {
      arreter();
      hote.remove();
    },
  };
}

const etat = (arrivees: ReadonlyArray<string>): EtatFil => ({
  anime: true,
  ids: new Set(["q", "r"]),
  arrivees: new Map(arrivees.map((id) => [id, 0])),
});

describe("réponse qui s'écrit", () => {
  it("dévoile peu à peu un paragraphe reçu d'un bloc, puis ne laisse aucune trace", async () => {
    using fil = monter(etat(["r"]));
    const corps = fil.repondre(PHRASE.repeat(4));
    await expect.poll(() => corps.dataset.revelation).toBe("");
    const debut = corps.offsetHeight;
    expect(debut).toBeLessThan(60);
    expect(CSS.highlights.has("j3-attente")).toBe(true);

    await expect.poll(() => corps.offsetHeight).toBeGreaterThan(debut);
    await expect.poll(() => corps.dataset.revelation, { timeout: 5_000 }).toBeUndefined();
    expect(corps.style.maxHeight).toBe("");
    expect(CSS.highlights.has("j3-attente")).toBe(false);
    expect(fil.defilant.hasAttribute("data-ecriture")).toBe(false);
  });

  it("montre tout de suite une réponse déjà là à l'ouverture", async () => {
    using fil = monter(etat([]));
    const corps = fil.repondre(PHRASE.repeat(4));
    await expect.poll(() => corps.offsetHeight).toBeGreaterThan(60);
    expect(corps.dataset.revelation).toBeUndefined();
  });
});

const apresRendu = () => new Promise<void>((resolve) => queueMicrotask(resolve));

/** Lettres déjà nettes : tout ce qui précède la première surbrillance. */
function lettresNettes(corps: HTMLElement) {
  let nettes = corps.textContent!.length;
  for (const nom of ["j3-attente", "j3-fondu-1", "j3-fondu-2", "j3-fondu-3"]) {
    for (const plage of CSS.highlights.get(nom) ?? []) {
      const avant = new Range();
      avant.setStart(corps, 0);
      avant.setEnd(plage.startContainer, plage.startOffset);
      nettes = Math.min(nettes, avant.toString().length);
    }
  }
  return nettes;
}

describe("texte déjà lu", () => {
  it("reste net quand le paragraphe suivant arrive", async () => {
    using fil = monter(etat(["r"]));
    const corps = fil.repondre(PHRASE);
    await expect.poll(() => corps.dataset.revelation).toBe("");
    await expect.poll(() => corps.dataset.revelation, { timeout: 5_000 }).toBeUndefined();

    const suite = document.createElement("p");
    suite.textContent = PHRASE.repeat(3);
    corps.append(suite);
    await expect.poll(() => corps.dataset.revelation).toBe("");
    expect(lettresNettes(corps)).toBeGreaterThanOrEqual(PHRASE.length);
  });

  it("ne se réécrit pas quand la réponse sort de la liste puis y revient", async () => {
    using fil = monter(etat(["r"]));
    const corps = fil.repondre(PHRASE.repeat(4));
    await expect.poll(() => corps.dataset.revelation).toBe("");
    await expect.poll(() => corps.dataset.revelation, { timeout: 5_000 }).toBeUndefined();
    const ligne = corps.parentElement!;
    const hauteur = corps.offsetHeight;

    ligne.remove();
    await apresRendu();
    fil.defilant.append(ligne);
    await apresRendu();
    expect(corps.dataset.revelation).toBeUndefined();
    expect(corps.offsetHeight).toBe(hauteur);
  });

  it("reste affiché quand il est arrivé pendant une pause de l'animation", async () => {
    let anime = true;
    using fil = monter({
      ...etat(["r"]),
      get anime() {
        return anime;
      },
    });
    const corps = fil.repondre(PHRASE);
    await expect.poll(() => corps.dataset.revelation).toBe("");
    anime = false;
    const suite = document.createElement("p");
    suite.textContent = PHRASE.repeat(3);
    corps.append(suite);
    await apresRendu();
    anime = true;
    corps.append(document.createElement("p"));
    await apresRendu();
    expect(lettresNettes(corps)).toBe(corps.textContent!.length);
  });
});

describe("suivi du bas", () => {
  it("descend sans à-coup, et laisse la main au premier geste", async () => {
    using fil = monter(etat([]));
    const { defilant } = fil;
    defilant.append(Object.assign(document.createElement("div"), { style: "height:900px" }));
    const bas = () => defilant.scrollHeight - defilant.clientHeight;
    defilant.scrollTo({ top: bas(), behavior: "smooth" });
    expect(defilant.scrollTop).toBeLessThan(bas());
    await expect.poll(() => defilant.scrollTop).toBeGreaterThan(20);

    defilant.dispatchEvent(new WheelEvent("wheel", { deltaY: -20 }));
    defilant.scrollTop = 30;
    await expect.poll(() => defilant.scrollTop).toBe(30);

    defilant.scrollTo({ top: bas(), behavior: "smooth" });
    await expect.poll(() => bas() - defilant.scrollTop).toBeLessThan(1);
  });
});

it("cale à droite l'état d'une commande dont la durée n'est pas connue", async () => {
  const timing = { status: "completed", startedAt: "2026-12-25T02:00:00.000Z", completedAt: null };
  await using screen = await render(
    <div className="flex w-80" data-testid="ligne">
      <BackgroundWorkStatus
        environmentId={"local" as never}
        label="En cours"
        timing={timing as never}
      />
    </div>,
  );
  const etiquette = document.createRange();
  etiquette.selectNodeContents(screen.getByText("En cours").element());
  expect(etiquette.getBoundingClientRect().right).toBeCloseTo(
    screen.getByTestId("ligne").element().getBoundingClientRect().right,
    0,
  );
});
