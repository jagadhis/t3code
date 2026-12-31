import type { ServerProviderSkill } from "@t3tools/contracts/server";
import { SKILL_MENTION_PATTERN } from "@t3tools/shared/composerInlineTokens";

/** Le moteur refuse d'ajouter un tel message au tour en cours : il lui faut son propre tour. */
export function citeUnSkill(
  texte: string,
  skills: ReadonlyArray<Pick<ServerProviderSkill, "name">>,
): boolean {
  const noms = new Set(skills.map((skill) => skill.name));
  return [...texte.matchAll(SKILL_MENTION_PATTERN)].some((trouve) => noms.has(trouve[2] ?? ""));
}
