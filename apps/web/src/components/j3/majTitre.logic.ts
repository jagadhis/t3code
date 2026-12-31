import { msg } from "gt-react";

import type { MessageResolver } from "~/i18n/messages";

/** « Mettre à jour Claude Code ? » : nomme ce qui change plutôt que le nombre de machines. */
export function titreMiseAJour(noms: ReadonlyArray<string>, m: MessageResolver): string {
  const [name, other] = noms;
  if (name === undefined || noms.length > 2) return m(msg("Install the updates?"));
  return other === undefined
    ? m(msg`Update ${{ name }}?`)
    : m(msg`Update ${{ name }} and ${{ other }}?`);
}
