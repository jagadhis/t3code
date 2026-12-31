const ECART_MIN_MS = 400;
const ECART_MAX_MS = 1_600;
const PREMIER_ECART_MS = 700;
const FIN_MS = 900;
/** Mieux vaut finir un peu tard que s'arrêter avant l'envoi suivant. */
const MARGE = 1.2;
const VITESSE_MIN = 120;

/**
 * Pixels par seconde que le texte peut descendre. Une liste de mots courts sortirait sinon sous
 * la saisie ; une longue réponse reçue d'un coup accélère, pour ne pas rester en retard.
 */
export function descenteMax(texte: {
  readonly resteHauteur: number;
  readonly termine: boolean;
}): number {
  return texte.termine
    ? Math.max(700, (texte.resteHauteur / FIN_MS) * 1_000)
    : Math.max(260, (texte.resteHauteur / ECART_MAX_MS) * 1_000);
}

/** Le nombre de lettres encore transparentes ou à demi visibles derrière la plume. */
export const FONDU = 24;

/**
 * Lettres par seconde pour que le texte reçu dure jusqu'au prochain envoi : sans ça il
 * s'écrit d'un trait puis attend.
 */
export function vitesseDEcriture(texte: {
  readonly reste: number;
  /** Temps depuis l'envoi précédent, `null` pour le premier. */
  readonly ecartMs: number | null;
  readonly termine: boolean;
}): number {
  const duree = texte.termine
    ? FIN_MS
    : texte.ecartMs === null
      ? PREMIER_ECART_MS
      : Math.min(ECART_MAX_MS, Math.max(ECART_MIN_MS, texte.ecartMs * MARGE));
  return Math.max(VITESSE_MIN, (texte.reste / duree) * 1_000);
}
