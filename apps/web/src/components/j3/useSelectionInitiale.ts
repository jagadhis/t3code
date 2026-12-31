import { useEffect } from "react";

import { useStableCallback } from "../../hooks/useStableCallback";

function descendre(lignes: number, suite: (minuteur: number) => void) {
  if (lignes === 0) return;
  document
    .querySelector("[role=dialog] input[role=combobox]")
    ?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
    );
  suite(window.setTimeout(() => descendre(lignes - 1, suite)));
}

/**
 * Amène la surbrillance de la palette sur une autre ligne que la première. La liste ne sait partir
 * que de la première : on descend avec la touche du clavier, pour que les flèches et le lecteur
 * d'écran repartent ensuite du bon endroit.
 */
export function useSelectionInitiale(rang: number | null, commencer: () => void) {
  const debut = useStableCallback(commencer);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- aligne la surbrillance interne du champ de recherche à l'ouverture
  useEffect(() => {
    if (rang === null) return;
    // The newest timer of the chain, so closing the palette stops all of it.
    let minuteur = window.setTimeout(() => {
      debut();
      descendre(rang, (suivant) => {
        minuteur = suivant;
      });
    });
    return () => window.clearTimeout(minuteur);
  }, [rang, debut]);
}
