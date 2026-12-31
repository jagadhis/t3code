/** Temps que met la page à rattraper le bas : assez long pour enchaîner deux lignes sans à-coup. */
const RATTRAPAGE_S = 0.16;
const STABILISATION_MS = 150;

interface Mouvement {
  readonly position: number;
  readonly vitesse: number;
}

/** Ressort sans rebond : la vitesse est gardée quand la cible recule, donc rien ne repart de zéro. */
export function rattraper(
  depart: Mouvement,
  cible: number,
  secondes: number,
  duree = RATTRAPAGE_S,
): Mouvement {
  const omega = 2 / duree;
  const ecart = depart.position - cible;
  const elan = depart.vitesse + omega * ecart;
  const reste = Math.exp(-omega * secondes);
  return {
    position: cible + (ecart + elan * secondes) * reste,
    vitesse: (depart.vitesse - omega * elan * secondes) * reste,
  };
}

/**
 * La liste suit la réponse avec le défilement « smooth » du navigateur, qui repart à l'arrêt à
 * chaque ligne : d'où des secousses. Ces appels-là sont repris par un seul mouvement continu.
 */
export function suivreEnDouceur(
  defilant: HTMLElement,
  texte: { readonly enCours: () => boolean; readonly repoussee: () => boolean },
) {
  let image = 0;
  let cible = 0;
  let versLeBas = false;
  let ecrit = 0;
  let quand = 0;
  let taille = "";
  let redimensionneLe = Number.NEGATIVE_INFINITY;
  let mouvement: Mouvement = { position: 0, vitesse: 0 };

  const maximum = () => Math.max(0, defilant.scrollHeight - defilant.clientHeight);
  const stopper = () => {
    cancelAnimationFrame(image);
    image = 0;
  };
  const avancer = (maintenant: number) => {
    // La liste a pu corriger la position elle-même : on repart de là, sans perdre l'élan.
    const corrige = defilant.scrollTop - ecrit;
    if (Math.abs(corrige) > 1) {
      mouvement = { ...mouvement, position: mouvement.position + corrige };
    }
    const max = maximum();
    const but = versLeBas ? max : Math.min(cible, max);
    const secondes = Math.min(0.05, Math.max(0, maintenant - quand) / 1_000);
    quand = maintenant;
    mouvement = rattraper(mouvement, but, secondes);
    const arrive = Math.abs(but - mouvement.position) < 0.3 && Math.abs(mouvement.vitesse) < 4;
    defilant.scrollTop = arrive ? but : mouvement.position;
    ecrit = defilant.scrollTop;
    redimensionne();
    image = arrive ? 0 : requestAnimationFrame(avancer);
  };

  const lireTaille = () => `${defilant.clientWidth}x${defilant.clientHeight}`;
  /** Les lignes se remesurent juste après la fenêtre : la liste recale alors le bas plusieurs fois. */
  const redimensionne = () => {
    const actuelle = lireTaille();
    if (taille !== "" && taille !== actuelle) redimensionneLe = performance.now();
    taille = actuelle;
    return performance.now() - redimensionneLe < STABILISATION_MS;
  };
  const viser = (but: number, auBas: boolean) => {
    cible = but;
    versLeBas = auBas;
    if (image !== 0) return;
    ecrit = defilant.scrollTop;
    mouvement = { position: ecrit, vitesse: 0 };
    quand = performance.now();
    image = requestAnimationFrame(avancer);
  };

  const natif = defilant.scrollTo;
  const natifRelatif = defilant.scrollBy;
  defilant.scrollTo = (options?: ScrollToOptions | number, y?: number) => {
    const but = typeof options === "object" ? options.top : undefined;
    const auBas = but !== undefined && but >= maximum() - 2;
    // La liste finit ses défilements par un recalage sec : sans objet tant que le texte s'écrit.
    // Une fenêtre redimensionnée, elle, doit garder le bas dès l'image suivante.
    const continu = auBas && !redimensionne() && (image !== 0 || texte.enCours());
    if (
      typeof options !== "object" ||
      but === undefined ||
      (options.behavior !== "smooth" && !continu)
    ) {
      stopper();
      Reflect.apply(natif, defilant, typeof options === "number" ? [options, y] : [options]);
      return;
    }
    viser(but, auBas);
  };
  // La liste compense par là ce qui grandit au-dessus, mais aussi la réponse qui s'allonge.
  defilant.scrollBy = (options?: ScrollToOptions | number, y?: number) => {
    const saut = typeof options === "object" ? (options.top ?? 0) : 0;
    const auBas = image !== 0 || maximum() - defilant.scrollTop <= 2 * saut + 2;
    if (saut > 0 && auBas && !redimensionne() && texte.enCours() && !texte.repoussee()) {
      viser(maximum(), true);
      return;
    }
    Reflect.apply(natifRelatif, defilant, typeof options === "number" ? [options, y] : [options]);
  };

  const gestes = ["wheel", "touchmove", "pointerdown", "keydown"] as const;
  for (const geste of gestes) defilant.addEventListener(geste, stopper, { passive: true });
  return {
    actif: () => image !== 0,
    stopper,
    arreter: () => {
      stopper();
      // Les méthodes d'origine sont sur le prototype.
      Reflect.deleteProperty(defilant, "scrollTo");
      Reflect.deleteProperty(defilant, "scrollBy");
      for (const geste of gestes) defilant.removeEventListener(geste, stopper);
    },
  };
}
