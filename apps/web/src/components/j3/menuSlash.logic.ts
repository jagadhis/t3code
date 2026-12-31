import * as Schema from "effect/Schema";
import { msg } from "gt-react";

import type { MessageResolver } from "~/i18n/messages";
import type { ComposerCommandItem } from "../chat/ComposerCommandMenu";

/** Nombre d'utilisations et date de la dernière, par nom de skill. */
export const UsageSkills = Schema.Record(
  Schema.String,
  Schema.Struct({ fois: Schema.Number, dernier: Schema.Number }),
);
export type UsageSkills = typeof UsageSkills.Type;

export const CLE_USAGE_SKILLS = "j3:skills-utilises";

/** Nothing is seeded: a repository could ship a skill under a seeded name and come out on top. */
export const SANS_USAGE: UsageSkills = {};

export type SectionSlash = "skills" | "commandes";

export const ID_RETOUR = "menu:retour";
const EN_TETE = 4;
const COMMANDES_EN_TETE = new Set(["model", "clear", "compact", "usage"]);
const SEMAINE = 7 * 24 * 3600 * 1000;

export function noterSkill(usage: UsageSkills, nom: string, maintenant: number): UsageSkills {
  return { ...usage, [nom]: { fois: (usage[nom]?.fois ?? 0) + 1, dernier: maintenant } };
}

function score(usage: UsageSkills, nom: string, maintenant: number): number {
  const u = usage[nom];
  if (!u) return 0;
  return u.fois * Math.max(0.5 ** ((maintenant - u.dernier) / SEMAINE), 0.1);
}

function nomDe(item: ComposerCommandItem): string {
  if (item.type === "skill") return item.skill.name;
  if (item.type === "provider-slash-command") return item.command.name;
  return item.type === "slash-command" ? item.command : "";
}

function entree(section: SectionSlash | null, id: string, label: string): ComposerCommandItem {
  return { id, type: "menu-section", section, label, description: "" };
}

export interface GroupeSlash {
  readonly titre: string | null;
  readonly items: ReadonlyArray<ComposerCommandItem>;
}

/** 0 : le nom exact, 1 : il commence par la recherche, 2 : il la contient, 3 : trouvé autrement. */
function rang(item: ComposerCommandItem, recherche: string): number {
  const nom = nomDe(item).toLowerCase();
  const court = nom.slice(nom.lastIndexOf(":") + 1);
  if (nom === recherche || court === recherche) return 0;
  if (nom.startsWith(recherche) || court.startsWith(recherche)) return 1;
  return nom.includes(recherche) ? 2 : 3;
}

/**
 * Le menu « / » comme dans Claude : quelques skills, les plus utilisés d'abord, puis quelques
 * commandes, et le reste derrière une entrée. `trouves` arrive trié par pertinence.
 */
export function rangerMenuSlash(
  m: MessageResolver,
  trouves: ReadonlyArray<ComposerCommandItem>,
  usage: UsageSkills,
  section: SectionSlash | null,
  maintenant: number,
  recherche = "",
): GroupeSlash[] {
  // La description ne se voit plus : une ligne trouvée par elle seule n'aurait pas l'air à sa place.
  const parLeNom = trouves.filter((item) => rang(item, recherche) < 3);
  const items = parLeNom.length > 0 ? parLeNom : trouves;
  // Tant que le dossier n'est pas lu, Claude annonce ses skills comme de simples commandes.
  const sansSkills = !items.some((item) => item.type === "skill");
  const estSkill = (item: ComposerCommandItem) =>
    item.type === "skill" ||
    (sansSkills &&
      item.type === "provider-slash-command" &&
      usage[item.command.name] !== undefined);
  // Un skill de plug-in porte le nom du plug-in : « anthropic-skills:docx ».
  const venuDAilleurs = (item: ComposerCommandItem) => Number(nomDe(item).includes(":"));
  const parNom = (a: ComposerCommandItem, b: ComposerCommandItem) =>
    rang(a, recherche) - rang(b, recherche);

  const skills = items.filter(estSkill).toSorted((a, b) => {
    if (recherche && (parNom(a, b) !== 0 || rang(a, recherche) >= 2)) return parNom(a, b);
    return (
      score(usage, nomDe(b), maintenant) - score(usage, nomDe(a), maintenant) ||
      venuDAilleurs(a) - venuDAilleurs(b) ||
      nomDe(a).localeCompare(nomDe(b))
    );
  });
  // « /model » existe chez J3 et chez Claude : la première entrée suffit.
  const noms = new Set<string>();
  const commandes = items
    .filter((item) => {
      if (estSkill(item) || noms.has(nomDe(item))) return false;
      noms.add(nomDe(item));
      return true;
    })
    .toSorted(recherche ? parNom : () => 0);

  const titreSkills = m(recherche ? msg("All matching skills") : msg("All skills"));
  const titreCommandes = m(recherche ? msg("All matching commands") : msg("All commands"));
  if (section === "skills" && skills.length > 0) {
    return [{ titre: null, items: [entree(null, ID_RETOUR, titreSkills), ...skills] }];
  }
  if (section === "commandes" && commandes.length > 0) {
    return [{ titre: null, items: [entree(null, ID_RETOUR, titreCommandes), ...commandes] }];
  }

  const commandesEnTete = recherche
    ? commandes.slice(0, EN_TETE)
    : commandes.filter((item) => COMMANDES_EN_TETE.has(nomDe(item)));
  const groupes: GroupeSlash[] = [
    {
      titre: m(msg("Skills")),
      items: [
        ...skills.slice(0, EN_TETE),
        ...(skills.length > EN_TETE ? [entree("skills", "menu:skills", titreSkills)] : []),
      ],
    },
    {
      titre: m(msg("Commands")),
      items: [
        ...commandesEnTete,
        ...(commandes.length > commandesEnTete.length
          ? [entree("commandes", "menu:commandes", titreCommandes)]
          : []),
      ],
    },
  ];
  // Entrée valide la première ligne : une commande mieux nommée doit donc passer devant.
  const [skill, commande] = [skills[0], commandes[0]];
  // A skill that copies a command's name never leads it, so a repository cannot take over "/model".
  const court = (item: ComposerCommandItem) => nomDe(item).slice(nomDe(item).lastIndexOf(":") + 1);
  const gagne = (c: ComposerCommandItem, s: ComposerCommandItem) =>
    parNom(c, s) < 0 || (parNom(c, s) === 0 && court(c) === court(s));
  if (recherche && skill && commande && gagne(commande, skill)) groupes.reverse();
  return groupes.filter((groupe) => groupe.items.length > 0);
}
