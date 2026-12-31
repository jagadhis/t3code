export const DUREE_MIN_MS = 1_000;
/** Avant l'outil ou le texte suivant, « Réflexion » ne ferait que clignoter. */
export const DELAI_REFLEXION_MS = 1_000;
const VIDE = "vide";

interface Ligne<A> {
  readonly cle: string;
  readonly contenu: A | null;
}

export interface ActiviteAffichee<A> extends Ligne<A> {
  readonly fil: string;
  /** Groupe d'outils : quand il change, l'outil affiché a rejoint l'historique au-dessus. */
  readonly portee: string;
  readonly reflexion: boolean;
  readonly depuis: number;
  readonly jusqua: number;
  readonly precedente: Ligne<A> | null;
}

export interface ActiviteRecue<A> extends Ligne<A> {
  readonly fil: string;
  readonly portee: string;
  readonly reflexion: boolean;
  readonly debutDeTour: boolean;
  readonly delaiPasse: boolean;
}

/**
 * Garde chaque libellé au moins une seconde, puis passe au plus récent. Seul un outil déjà passé
 * dans l'historique cède sa place plus tôt : il reste lisible juste au-dessus.
 */
export function suivreActivite<A>(
  affichee: ActiviteAffichee<A> | null,
  recue: ActiviteRecue<A>,
  maintenant: () => number,
): ActiviteAffichee<A> {
  const { fil, portee, cle, contenu, reflexion, debutDeTour, delaiPasse } = recue;
  const montrer = (precedente: Ligne<A> | null): ActiviteAffichee<A> => ({
    fil,
    portee,
    cle,
    contenu,
    reflexion,
    depuis: maintenant(),
    jusqua: maintenant() + DUREE_MIN_MS,
    precedente,
  });
  const patienter = (precedente: Ligne<A> | null): ActiviteAffichee<A> => ({
    fil,
    portee,
    cle: VIDE,
    contenu: null,
    reflexion: true,
    depuis: maintenant(),
    jusqua: maintenant() + DELAI_REFLEXION_MS,
    precedente,
  });

  if (affichee === null || affichee.fil !== fil) {
    return reflexion && !debutDeTour ? patienter(null) : montrer(null);
  }
  const sortante = { cle: affichee.cle, contenu: affichee.contenu };
  if (affichee.cle === cle && (reflexion || affichee.portee === portee)) {
    const precedente = delaiPasse ? null : affichee.precedente;
    return affichee.contenu === contenu &&
      affichee.precedente === precedente &&
      affichee.portee === portee
      ? affichee
      : { ...affichee, portee, contenu, precedente };
  }
  if (affichee.cle === VIDE) return reflexion && !delaiPasse ? affichee : montrer(sortante);
  if (!affichee.reflexion && affichee.portee !== portee) {
    return reflexion ? patienter(sortante) : montrer(sortante);
  }
  const seconde = affichee.depuis + DUREE_MIN_MS;
  const sursis = affichee.jusqua > seconde;
  if (reflexion && !affichee.reflexion && !sursis) {
    return { ...affichee, jusqua: Math.max(seconde, maintenant()) + DELAI_REFLEXION_MS };
  }
  if (!reflexion && sursis) return { ...affichee, jusqua: seconde };
  return delaiPasse ? montrer(sortante) : affichee;
}
