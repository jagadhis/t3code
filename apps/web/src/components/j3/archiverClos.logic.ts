import { msg, part, plural } from "gt-react";

import type { MessageResolver } from "~/i18n/messages";

export function questionArchivage(count: number, m: MessageResolver): string {
  return m(
    msg`${plural(
      { count },
      {
        one: "Archive the settled thread?\nIt stays available in Settings > Archive.",
        other: part`Archive ${{ count }} settled threads?\nThey stay available in Settings > Archive.`,
      },
    )}`,
  );
}

export function messageEchec(count: number, m: MessageResolver): string {
  return m(
    msg`${plural(
      { count },
      {
        one: part`${{ count }} thread could not be archived`,
        other: part`${{ count }} threads could not be archived`,
      },
    )}`,
  );
}

/** Archive les fils un par un, sans s'arrêter à un échec, et renvoie le nombre d'échecs. */
export async function archiverTout<Fil>(
  fils: ReadonlyArray<Fil>,
  archiver: (fil: Fil) => Promise<boolean>,
): Promise<number> {
  let echecs = 0;
  for (const fil of fils) {
    const reussi = await archiver(fil).catch(() => false);
    if (!reussi) echecs += 1;
  }
  return echecs;
}
