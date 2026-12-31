/** Relevés image par image sur l'app Claude. */
export const DUREE_ACCUEIL_MS = 400;
export const COURBE_ACCUEIL = "cubic-bezier(0.32, 0.72, 0, 1)";

let depart: { readonly haut: number; readonly quand: number } | null = null;

/** Haut de la zone de saisie, à l'écran, au moment où l'accueil devient une conversation. */
export function noterDepartDeLAccueil(haut: number) {
  depart = { haut, quand: performance.now() };
}

export function departDeLAccueil() {
  return depart && performance.now() - depart.quand < DUREE_ACCUEIL_MS ? depart : null;
}
