import { useLayoutEffect, useState, type ReactNode } from "react";

import { useDeadlinePassed } from "../../hooks/useDeadline";
import { suivreActivite, type ActiviteAffichee } from "./activiteLisible.logic";

/** Au-delà, la ligne était partie : ce qu'elle montrait est déjà dans l'historique. */
const REPRISE_MS = 100;
const DEBUT_DE_TOUR_MS = 1_500;

/** La ligne en cours est recréée quand elle change de nature : ce qu'elle montrait doit rester. */
let derniere: { readonly etat: ActiviteAffichee<ReactNode>; readonly quand: number } | null = null;

function reprendre(): ActiviteAffichee<ReactNode> | null {
  return derniere && Date.now() - derniere.quand < REPRISE_MS ? derniere.etat : null;
}

/** L'activité en cours reste lisible une seconde, puis laisse la place à la plus récente. */
export function ActiviteLisible({
  fil,
  portee,
  cle,
  reflexion = false,
  tourCommenceLe = null,
  children,
}: {
  fil: string;
  portee: string;
  cle: string;
  reflexion?: boolean;
  tourCommenceLe?: string | null;
  children: ReactNode;
}) {
  const recue = { fil, portee, cle, contenu: children, reflexion };
  const [etat, setEtat] = useState<ActiviteAffichee<ReactNode>>(() => {
    const debutDeTour =
      tourCommenceLe !== null && Date.now() - Date.parse(tourCommenceLe) < DEBUT_DE_TOUR_MS;
    const avant = reprendre();
    const delaiPasse = avant !== null && Date.now() >= avant.jusqua;
    const suite = suivreActivite(avant, { ...recue, debutDeTour, delaiPasse }, Date.now);
    // L'ancienne ligne s'efface déjà d'elle-même.
    return { ...suite, precedente: null };
  });
  const delaiPasse = useDeadlinePassed(etat.jusqua);
  const affichee = suivreActivite(etat, { ...recue, debutDeTour: false, delaiPasse }, Date.now);
  if (affichee !== etat) setEtat(affichee);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- hands the shown label over to the row that replaces this one
  useLayoutEffect(() => {
    derniere = { etat: affichee, quand: Date.now() };
    return () => {
      derniere = { etat: affichee, quand: Date.now() };
    };
  }, [affichee]);

  const { precedente } = affichee;
  return (
    <div
      data-mouvement="outil"
      data-mouvement-contenu={affichee.cle}
      className="relative min-h-7 w-full min-w-0 overflow-clip"
    >
      {precedente ? (
        <div
          key={`sort:${precedente.cle}`}
          aria-hidden
          className="activite-sort absolute inset-x-0 top-0 motion-reduce:hidden"
        >
          {precedente.contenu}
        </div>
      ) : null}
      <div key={affichee.cle} className={precedente ? "activite-entre" : undefined}>
        {affichee.contenu}
      </div>
    </div>
  );
}
