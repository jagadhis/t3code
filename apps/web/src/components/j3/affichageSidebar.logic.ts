import { type Msg, msg } from "gt-react";

// Assez douces pour ne pas passer pour un statut : ni vert, ni ambre, ni indigo.
export const COULEURS_NUAGE = [
  { nom: msg("Pink"), valeur: "#e58ca3" },
  { nom: msg("Sky blue"), valeur: "#86bce0" },
  { nom: msg("Peach"), valeur: "#e0a88a" },
  { nom: msg("Lilac"), valeur: "#c0a6dc" },
  { nom: msg("Turquoise"), valeur: "#76bdb8" },
  { nom: msg("Gray"), valeur: "#c9c5bf" },
] as const;

/** Couleur choisie, sinon la première libre de la palette, dans un ordre stable. */
export function couleursDesMachines(
  ids: ReadonlyArray<string>,
  choix: Readonly<Record<string, string>>,
): ReadonlyMap<string, string> {
  const prises = new Set(ids.flatMap((id) => choix[id] ?? []));
  const libres = COULEURS_NUAGE.map((couleur) => couleur.valeur).filter((c) => !prises.has(c));
  const palette = libres.length > 0 ? libres : COULEURS_NUAGE.map((couleur) => couleur.valeur);
  let rang = 0;
  return new Map([...ids].sort().map((id) => [id, choix[id] ?? palette[rang++ % palette.length]!]));
}

export function attendUneReponse(fil: {
  readonly hasPendingApprovals: boolean;
  readonly hasPendingUserInput: boolean;
  readonly pendingSubagentRequest?: unknown;
}): boolean {
  return fil.hasPendingApprovals || fil.hasPendingUserInput || fil.pendingSubagentRequest != null;
}

export type SectionInbox = "toi" | "termine" | "recents";
export const SECTIONS_INBOX: ReadonlyArray<{
  readonly id: SectionInbox;
  readonly titre: string | Msg;
}> = [
  { id: "toi", titre: msg({ context: "sidebar section" })`Needs you` },
  { id: "termine", titre: msg({ context: "sidebar section" })`Done` },
  { id: "recents", titre: msg({ context: "sidebar section" })`Already read` },
];

/** Range les fils par urgence. Un groupe reste entier, à la place de son fil le plus urgent. */
export function rangerInbox<
  Fil extends { readonly group?: { readonly id: string } | null | undefined },
>(
  fils: ReadonlyArray<Fil>,
  sectionDe: (fil: Fil) => SectionInbox,
): ReadonlyArray<{ readonly id: SectionInbox; readonly fils: ReadonlyArray<Fil> }> {
  const rang = (fil: Fil) => SECTIONS_INBOX.findIndex(({ id }) => id === sectionDe(fil));
  const rangDuGroupe = new Map<string, number>();
  for (const fil of fils) {
    if (fil.group)
      rangDuGroupe.set(
        fil.group.id,
        Math.min(rang(fil), rangDuGroupe.get(fil.group.id) ?? SECTIONS_INBOX.length),
      );
  }
  return SECTIONS_INBOX.map(({ id }, index) => ({
    id,
    fils: fils.filter((fil) => (fil.group ? rangDuGroupe.get(fil.group.id) : rang(fil)) === index),
  }));
}
