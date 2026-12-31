import { useLayoutEffect, useRef } from "react";

import { useStableCallback } from "../../hooks/useStableCallback";
import { relierBarre } from "./barreDefilement";

/**
 * La barre native s'arrête sous l'en-tête, alors que la carte monte plus haut : celle-ci suit la
 * carte de bord à bord. Le clavier et la molette passent toujours par la zone native.
 */
export function BarreConversation({
  defilant,
  onSaisie,
}: {
  readonly defilant: HTMLElement | null;
  readonly onSaisie: () => void;
}) {
  const pisteRef = useRef<HTMLDivElement>(null);
  const curseurRef = useRef<HTMLDivElement>(null);
  const saisir = useStableCallback(onSaisie);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- mirrors the native scroll position onto the drawn thumb
  useLayoutEffect(() => {
    const piste = pisteRef.current;
    const curseur = curseurRef.current;
    if (!defilant || !piste || !curseur) return;
    return relierBarre({ defilant, piste, curseur, onSaisie: saisir });
  }, [defilant, saisir]);

  return (
    <div
      ref={pisteRef}
      aria-hidden
      className="group/barre absolute top-[calc(5px-var(--chat-header-height,0px))] right-0 bottom-[5px] z-10 w-2.5 [-webkit-app-region:no-drag]"
    >
      <div
        ref={curseurRef}
        className="ms-[3px] w-1 rounded-full bg-(--app-scrollbar-thumb) group-hover/barre:bg-(--app-scrollbar-thumb-hover) group-active/barre:bg-(--app-scrollbar-thumb-hover)"
      />
    </div>
  );
}
