import { observeResize } from "~/lib/observeResize";

const TAILLE_MIN_PX = 32;

/** Fait suivre au curseur dessiné le défilement natif, et l'inverse quand on l'attrape. */
export function relierBarre(barre: {
  readonly defilant: HTMLElement;
  readonly piste: HTMLElement;
  readonly curseur: HTMLElement;
  readonly onSaisie: () => void;
}): () => void {
  const { defilant, piste, curseur, onSaisie } = barre;
  let prise: number | null = null;

  const placer = () => {
    const { scrollHeight, clientHeight, scrollTop } = defilant;
    const course = scrollHeight - clientHeight;
    piste.hidden = course < 1;
    if (course < 1) return;
    const longueur = piste.clientHeight;
    const taille = Math.max(TAILLE_MIN_PX, (longueur * clientHeight) / scrollHeight);
    const avance = Math.min(1, Math.max(0, scrollTop / course));
    curseur.style.height = `${taille}px`;
    curseur.style.transform = `translateY(${avance * (longueur - taille)}px)`;
  };

  const deplacer = (evenement: PointerEvent) => {
    if (prise === null) return;
    const libre = piste.clientHeight - curseur.offsetHeight;
    const haut = evenement.clientY - piste.getBoundingClientRect().top - prise;
    defilant.scrollTop = (haut / libre) * (defilant.scrollHeight - defilant.clientHeight);
  };
  const saisir = (evenement: PointerEvent) => {
    if (evenement.button !== 0) return;
    evenement.preventDefault();
    piste.setPointerCapture(evenement.pointerId);
    const { top, bottom, height } = curseur.getBoundingClientRect();
    const dessus = evenement.clientY >= top && evenement.clientY <= bottom;
    prise = dessus ? evenement.clientY - top : height / 2;
    onSaisie();
    deplacer(evenement);
  };
  const lacher = () => {
    prise = null;
  };

  let tailles: Array<() => void> = [];
  const observer = () => {
    for (const arreter of tailles) arreter();
    tailles = [defilant, ...defilant.children].map((element) => observeResize(element, placer));
  };
  const enfants = new MutationObserver(observer);
  enfants.observe(defilant, { childList: true });
  observer();
  placer();
  defilant.dataset.barreJ3 = "";
  defilant.addEventListener("scroll", placer, { passive: true });
  piste.addEventListener("pointerdown", saisir);
  piste.addEventListener("pointermove", deplacer);
  piste.addEventListener("lostpointercapture", lacher);
  return () => {
    delete defilant.dataset.barreJ3;
    defilant.removeEventListener("scroll", placer);
    piste.removeEventListener("pointerdown", saisir);
    piste.removeEventListener("pointermove", deplacer);
    piste.removeEventListener("lostpointercapture", lacher);
    enfants.disconnect();
    for (const arreter of tailles) arreter();
  };
}
