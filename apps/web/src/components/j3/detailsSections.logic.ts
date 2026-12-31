import { msg, type Msg } from "gt-react";

import {
  isDefaultThreadDetailsOrder,
  moveThreadDetailsBlock,
  type ThreadDetailsBlockId,
} from "../chat/threadDetailsItems";

const TITRES = { environnement: msg("Environment"), utilisation: msg("Usage") } as const;

type Titre = keyof typeof TITRES;

const SECTION_DU_BLOC: Partial<Record<ThreadDetailsBlockId, Titre>> = {
  environment: "environnement",
  workspace: "environnement",
  openIn: "environnement",
  scripts: "environnement",
  branch: "environnement",
  git: "environnement",
  repositories: "environnement",
  usage: "utilisation",
  context: "utilisation",
  machineLoad: "utilisation",
};

export interface SectionDetails {
  readonly id: string;
  /** Absent quand le bloc affiche lui-même son titre (serveurs, tâches…). */
  readonly titre: string | Msg | null;
  readonly blocs: ThreadDetailsBlockId[];
}

/** Range les blocs par section : une section se place là où se trouve son premier bloc. */
export function sectionsDetails(order: ReadonlyArray<ThreadDetailsBlockId>): SectionDetails[] {
  const sections = new Map<string, SectionDetails>();
  for (const bloc of order) {
    const nom = SECTION_DU_BLOC[bloc];
    const id = nom ?? bloc;
    const section = sections.get(id);
    if (section) section.blocs.push(bloc);
    else sections.set(id, { id, titre: nom ? TITRES[nom] : null, blocs: [bloc] });
  }
  return [...sections.values()];
}

/** Dans sa section, une ligne se déplace seule ; vers une autre, elle emmène toute la sienne. */
export function deplacerBloc(
  order: ReadonlyArray<ThreadDetailsBlockId>,
  bloc: ThreadDetailsBlockId,
  cible: ThreadDetailsBlockId,
): ThreadDetailsBlockId[] {
  const sections = sectionsDetails(order);
  const rangee = sections.flatMap((section) => section.blocs);
  const depart = sections.findIndex((section) => section.blocs.includes(bloc));
  const arrivee = sections.findIndex((section) => section.blocs.includes(cible));
  if (depart === arrivee) {
    return [...moveThreadDetailsBlock(rangee, bloc, cible)] as ThreadDetailsBlockId[];
  }
  sections.splice(arrivee, 0, ...sections.splice(depart, 1));
  const suivant = sections.flatMap((section) => section.blocs);
  return isDefaultThreadDetailsOrder(suivant) ? [] : suivant;
}
