import { useState } from "react";

import { ScrollToEndButton } from "../chat/TimelineOverlays";

/** Flèche « aller en bas » : elle reste montée le temps de s'effacer. */
export function FlecheBas({
  visible,
  ...bouton
}: { readonly visible: boolean } & Parameters<typeof ScrollToEndButton>[0]) {
  const [montee, setMontee] = useState(visible);
  if (visible && !montee) setMontee(true);
  if (!visible && !montee) return null;
  return (
    <div
      className={visible ? undefined : "fleche-bas-sort"}
      inert={!visible}
      onAnimationEnd={(evenement) => {
        if (evenement.animationName === "fleche-bas-sort") setMontee(false);
      }}
    >
      <ScrollToEndButton {...bouton} />
    </div>
  );
}
