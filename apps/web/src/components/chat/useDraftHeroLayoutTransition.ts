import { useStableCallback } from "../../hooks/useStableCallback";
import { useLayoutEffect, useRef } from "react";
import { DRAFT_HERO_TRANSITION_ANIMATION_ID } from "./draftHeroTransition";
import { COURBE_ACCUEIL, noterDepartDeLAccueil } from "../j3/departAccueil";

/** Claude ne montre le panneau qu'une fois la saisie presque arrivée : avant, il la décale. */
const DELAI_PANNEAU_MS = 130;

function retarderPanneau() {
  const panneau = document.querySelector<HTMLElement>("[data-thread-details-panel=inline]");
  if (!panneau) return;
  panneau.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 90,
    delay: DELAI_PANNEAU_MS,
    easing: "ease-out",
    fill: "backwards",
  });
  // Le thème dessine les deux cartes ici : la conversation garde sa largeur jusque-là.
  const colonne = panneau.closest<HTMLElement>("[data-chat-column]");
  colonne?.animate([{ right: "0px" }, { right: "0px" }], {
    pseudoElement: "::before",
    duration: DELAI_PANNEAU_MS,
  });
  colonne?.animate([{ opacity: 0 }, { opacity: 0 }], {
    pseudoElement: "::after",
    duration: DELAI_PANNEAU_MS,
  });
}

/** Le titre d'accueil disparaît au même rendu que l'envoi : une copie s'efface à sa place. */
function effacerTitre(titre: { element: HTMLElement; cadre: DOMRect }) {
  const copie = titre.element.cloneNode(true) as HTMLElement;
  const { top, left, width } = titre.cadre;
  copie.ariaHidden = "true";
  copie.inert = true;
  copie.classList.remove("accueil-titre");
  copie.style.cssText = `position:fixed;top:${top}px;left:${left}px;width:${width}px;pointer-events:none`;
  document.body.append(copie);
  const sortie = copie.animate(
    [
      { opacity: 1, transform: "none" },
      { opacity: 0, transform: "translateY(-6px)" },
    ],
    { duration: 70, easing: "ease-in", fill: "forwards" },
  );
  const retirer = () => copie.remove();
  sortie.finished.then(retirer, retirer);
}

export function useDraftHeroLayoutTransition(
  isDraftHeroState: boolean,
  animationsActive: boolean,
  animationDurationMs: number,
) {
  const transitionGroupRef = useRef<HTMLDivElement | null>(null);
  const composerAnchorRef = useRef<HTMLDivElement | null>(null);
  const previousStateRef = useRef<boolean | null>(null);
  const previousComposerRectRef = useRef<DOMRect | null>(null);
  const animationRef = useRef<Animation | null>(null);
  const titreRef = useRef<{ element: HTMLElement; cadre: DOMRect } | null>(null);
  const captureComposerRect = useStableCallback(() => {
    const titre = transitionGroupRef.current?.querySelector<HTMLElement>("[data-accueil-titre]");
    titreRef.current = titre ? { element: titre, cadre: titre.getBoundingClientRect() } : null;
    previousComposerRectRef.current = composerAnchorRef.current?.getBoundingClientRect() ?? null;
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- measures the committed composer rect and starts a FLIP Web Animation before paint
  useLayoutEffect(() => {
    const transitionGroup = transitionGroupRef.current;
    const nextComposerRect = composerAnchorRef.current?.getBoundingClientRect() ?? null;
    // Comme dans Claude, une nouvelle conversation s'ouvre avec la saisie déjà au centre.
    const stateChanged = previousStateRef.current === true && !isDraftHeroState;
    const mobileComposerTransitionActive =
      typeof document !== "undefined" &&
      document.documentElement.dataset.mobileComposerRouteTransition === "true";

    animationRef.current?.cancel();
    animationRef.current = null;
    const previousComposerRect = previousComposerRectRef.current;
    if (
      stateChanged &&
      animationsActive &&
      !mobileComposerTransitionActive &&
      transitionGroup &&
      previousComposerRect &&
      nextComposerRect &&
      typeof transitionGroup.animate === "function"
    ) {
      const translateX = previousComposerRect.left - nextComposerRect.left;
      const translateY = previousComposerRect.top - nextComposerRect.top;
      if (Math.abs(translateX) >= 0.5 || Math.abs(translateY) >= 0.5) {
        noterDepartDeLAccueil(previousComposerRect.top);
        const animation = transitionGroup.animate(
          [
            { transform: `translate3d(${translateX}px, ${translateY}px, 0)` },
            { transform: "translate3d(0, 0, 0)" },
          ],
          {
            duration: animationDurationMs,
            easing: COURBE_ACCUEIL,
          },
        );
        animation.id = DRAFT_HERO_TRANSITION_ANIMATION_ID;
        animationRef.current = animation;
        void animation.finished
          .catch(() => undefined)
          .then(() => {
            if (animationRef.current === animation) animationRef.current = null;
          });
      }
    }
    if (stateChanged && animationsActive && !isDraftHeroState && titreRef.current) {
      effacerTitre(titreRef.current);
      retarderPanneau();
    }
    titreRef.current = null;
    previousStateRef.current = isDraftHeroState;
    previousComposerRectRef.current = nextComposerRect;
  }, [animationDurationMs, animationsActive, isDraftHeroState]);

  return { transitionGroupRef, composerAnchorRef, captureComposerRect } as const;
}
