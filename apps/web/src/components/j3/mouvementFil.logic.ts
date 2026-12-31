/** Déplacement vu à l'écran ; un simple défilement, sans changement de contenu, n'en est pas un. */
export function deplacementVisible(ligne: {
  readonly contenu: number;
  readonly defilement: number;
  readonly contenuRetreci: boolean;
}): number {
  if (Math.abs(ligne.contenu) < 0.5 && !ligne.contenuRetreci) return 0;
  return ligne.contenu - ligne.defilement;
}

/**
 * Lignes arrivées en direct. Un historique qui se charge ou un changement de conversation
 * n'en compte aucune, sauf le tout premier message, envoyé à l'instant.
 */
export function lignesArrivees(
  connues: ReadonlySet<string>,
  ids: ReadonlyArray<string>,
  premierEnvoi: boolean,
): ReadonlyArray<string> {
  if (connues.size === 0) return premierEnvoi ? ids : [];
  const premiereConnue = ids.findIndex((id) => connues.has(id));
  if (premiereConnue === -1) return [];
  return ids.filter((id, index) => index > premiereConnue && !connues.has(id));
}
