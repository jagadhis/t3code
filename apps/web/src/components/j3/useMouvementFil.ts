import { useLayoutEffect, useRef } from "react";

import { useMediaQuery } from "../../hooks/useMediaQuery";
import { animerFil, type EtatFil } from "./mouvementFil";
import { lignesArrivees } from "./mouvementFil.logic";

/** La fin d'un tour replie ses lignes juste après que le travail s'arrête. */
const TRAINE_MS = 1_200;
const ENVOI_RECENT_MS = 5_000;
/** À l'ouverture, les lignes se mesurent et la suite déjà écrite arrive : rien de tout ça n'est neuf. */
const CALME_MS = 400;

export function useMouvementFil(fil: {
  readonly defilant: HTMLElement | null;
  readonly identite: string;
  readonly lignes: ReadonlyArray<{ readonly id: string }>;
  readonly enCours: boolean;
  readonly suspendu: boolean;
  readonly synchronise: boolean;
  /** Date du premier message quand la conversation ne contient que lui. */
  readonly premierEnvoiLe: string | null;
}) {
  const { defilant, identite, lignes, enCours, suspendu, synchronise, premierEnvoiLe } = fil;
  const reduit = useMediaQuery("(prefers-reduced-motion: reduce)");
  const suivi = useRef({
    identite: null as string | null,
    ids: new Set<string>() as ReadonlySet<string>,
    arrivees: new Map<string, number>(),
    animeJusqua: 0,
    ouverture: false,
    calmeJusqua: 0,
    enCours: false,
    suspendu: false,
  });

  const mouvement = useRef<ReturnType<typeof animerFil> | null>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- records which rows just arrived, before the DOM observer of the same commit runs
  useLayoutEffect(() => {
    const etat = suivi.current;
    const maintenant = performance.now();
    const ids = lignes.map((ligne) => ligne.id);
    if (etat.identite !== identite) {
      etat.identite = identite;
      etat.ids = new Set();
      etat.arrivees.clear();
      etat.animeJusqua = 0;
      etat.enCours = false;
      etat.ouverture = true;
      mouvement.current?.oublier();
    }
    const premierEnvoi =
      premierEnvoiLe !== null && Date.now() - Date.parse(premierEnvoiLe) < ENVOI_RECENT_MS;
    if (premierEnvoi) {
      etat.ouverture = false;
      etat.calmeJusqua = 0;
    }
    if (etat.ouverture) etat.calmeJusqua = maintenant + CALME_MS;
    if (synchronise) etat.ouverture = false;
    const calme = etat.ouverture || maintenant < etat.calmeJusqua;
    const arrivees = calme ? [] : lignesArrivees(etat.ids, ids, premierEnvoi);
    for (const id of arrivees) etat.arrivees.set(id, maintenant);
    if (enCours || etat.enCours || arrivees.length > 0) etat.animeJusqua = maintenant + TRAINE_MS;
    etat.ids = new Set(ids);
    etat.enCours = enCours;
    etat.suspendu = suspendu;
  }, [enCours, identite, lignes, premierEnvoiLe, suspendu, synchronise]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- observes the list's DOM to animate rows it moves
  useLayoutEffect(() => {
    if (!defilant || reduit) return;
    const lire = (): EtatFil => {
      const etat = suivi.current;
      const maintenant = performance.now();
      const calme = etat.ouverture || maintenant < etat.calmeJusqua;
      return {
        anime: !calme && !etat.suspendu && (etat.enCours || maintenant < etat.animeJusqua),
        calme,
        ids: etat.ids,
        arrivees: etat.arrivees,
      };
    };
    const anime = animerFil(defilant, lire);
    mouvement.current = anime;
    return () => {
      mouvement.current = null;
      anime.arreter();
    };
  }, [defilant, reduit]);
}
