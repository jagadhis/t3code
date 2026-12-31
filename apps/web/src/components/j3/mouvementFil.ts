import { deplacementVisible } from "./mouvementFil.logic";
import { suivreEnDouceur } from "./suiviFluide";
import { creerRevelation } from "./revelationTexte";
import { DUREE_ACCUEIL_MS, COURBE_ACCUEIL, departDeLAccueil } from "./departAccueil";

const COURBE = "cubic-bezier(0.22, 1, 0.36, 1)";
const DUREE_GLISSE_MS = 260;
const DUREE_ENTREE_MS = 220;
const DUREE_SORTIE_MS = 100;
/** Une ligne nouvelle peut être montée un peu après être arrivée dans les données. */
const DELAI_MONTAGE_MS = 1_000;
const RECALAGE_MS = 300;

interface Position {
  readonly element: HTMLElement;
  /** Ce qu'on déplace : la liste enferme chaque ligne dans une boîte qui rogne ce qui en sort. */
  readonly mobile: HTMLElement;
  /** Haut dans le contenu défilant (ou dans sa ligne, pour un bloc interne), sans l'animation. */
  readonly haut: number;
  readonly hauteur: number;
  /** Depuis le bord gauche de la zone défilante : la copie qui s'efface sort de sa colonne. */
  readonly gauche: number;
  readonly largeur: number;
  /** Ce qu'affiche un bloc interne : il survit au changement de ligne qui le porte. */
  readonly contenu: string | undefined;
}

export interface EtatFil {
  readonly anime: boolean;
  /** La conversation vient de s'ouvrir : ses lignes se mettent en place. */
  readonly calme?: boolean;
  readonly ids: ReadonlySet<string>;
  readonly arrivees: ReadonlyMap<string, number>;
}

/** Suivies ici plutôt que lues dans le style : un élément retiré de la page n'en a plus. */
const glisses = new WeakMap<HTMLElement, { animation: Animation; depuis: number }>();
const fondus = new WeakMap<HTMLElement, { animation: Animation; depuis: number }>();

function avancement(animation: Animation): number {
  return animation.effect?.getComputedTiming().progress ?? 1;
}

function decalageEnCours(element: HTMLElement): number {
  const glisse = glisses.get(element);
  return glisse ? glisse.depuis * (1 - avancement(glisse.animation)) : 0;
}

function opaciteEnCours(element: HTMLElement): number {
  const fondu = fondus.get(element);
  return fondu ? fondu.depuis + (1 - fondu.depuis) * avancement(fondu.animation) : 1;
}

interface Rythme {
  readonly duration: number;
  readonly easing: string;
  readonly delay?: number;
}

function glisser(
  element: HTMLElement,
  depuis: number,
  rythme: Rythme = { duration: DUREE_GLISSE_MS, easing: COURBE },
) {
  glisses.get(element)?.animation.cancel();
  glisses.delete(element);
  if (Math.abs(depuis) < 0.5) return;
  const animation = element.animate(
    [{ transform: `translateY(${depuis}px)` }, { transform: "none" }],
    { id: "fil-glisse", fill: "backwards", ...rythme },
  );
  glisses.set(element, { animation, depuis });
  return animation;
}

function apparaitre(element: HTMLElement, delay: number, depuis = 0) {
  fondus.get(element)?.animation.cancel();
  fondus.delete(element);
  if (depuis > 0.98) return;
  const animation = element.animate([{ opacity: depuis }, { opacity: 1 }], {
    id: "fil-entre",
    duration: DUREE_ENTREE_MS,
    delay,
    easing: "ease-out",
    fill: "backwards",
  });
  fondus.set(element, { animation, depuis });
}

function entrer(element: HTMLElement, delay: number) {
  apparaitre(element, delay);
  glisser(element, 6, { duration: DUREE_ENTREE_MS, delay, easing: COURBE });
}

/**
 * Rend fluide ce que la liste déplace d'un coup : elle positionne ses lignes en absolu, donc on
 * corrige avant l'affichage, dans la microtâche qui suit chaque rendu.
 */
export function animerFil(defilant: HTMLElement, lireEtat: () => EtatFil) {
  let positions = new Map<string, Position>();
  let defilement = defilant.scrollTop;
  let hauteurContenu = defilant.scrollHeight;
  let dernierRepli = Number.NEGATIVE_INFINITY;
  let releveDiffere: ReturnType<typeof setTimeout> | undefined;
  let perimees = false;

  const relever = () => {
    const suivantes = new Map<string, Position>();
    const zone = defilant.getBoundingClientRect();
    const origine = zone.top - defilant.scrollTop;
    for (const ligne of defilant.querySelectorAll<HTMLElement>("[data-timeline-row-id]")) {
      const id = ligne.dataset.timelineRowId;
      const cadre = ligne.getBoundingClientRect();
      if (id === undefined || cadre.width === 0) continue;
      const mobile = ligne.closest<HTMLElement>('[style*="contain"]') ?? ligne;
      const haut = cadre.top - decalageEnCours(mobile);
      suivantes.set(id, {
        element: ligne,
        mobile,
        haut: haut - origine,
        hauteur: cadre.height,
        gauche: cadre.left - zone.left,
        largeur: cadre.width,
        contenu: undefined,
      });
      for (const bloc of ligne.querySelectorAll<HTMLElement>("[data-mouvement]")) {
        const interne = bloc.getBoundingClientRect();
        suivantes.set(`${id}\0${bloc.dataset.mouvement}`, {
          element: bloc,
          mobile: bloc,
          haut: interne.top - decalageEnCours(bloc) - cadre.top,
          hauteur: interne.height,
          gauche: interne.left - zone.left,
          largeur: interne.width,
          contenu: bloc.dataset.mouvementContenu,
        });
      }
    }
    return suivantes;
  };

  /** `haut` est la place affichée dans le contenu défilant, animation comprise. */
  const laisserPartir = (position: Position, haut: number, opacite: number) => {
    const hote = defilant.parentElement;
    if (!hote || opacite < 0.05) return;
    const fantome = position.element.cloneNode(true) as HTMLElement;
    for (const noeud of [fantome, ...fantome.querySelectorAll("*")]) {
      noeud.removeAttribute("id");
      noeud.removeAttribute("data-timeline-row-id");
      noeud.removeAttribute("data-message-id");
    }
    fantome.ariaHidden = "true";
    fantome.inert = true;
    const cadre = defilant.getBoundingClientRect();
    const cadreHote = hote.getBoundingClientRect();
    const saisie = document.querySelector("[data-chat-composer-overlay]");
    const bas = Math.min(cadre.bottom, saisie?.getBoundingClientRect().top ?? cadre.bottom);
    const couche = document.createElement("div");
    couche.className = "pointer-events-none absolute overflow-clip";
    couche.style.cssText = `top:${cadre.top - cadreHote.top}px;left:0;width:${defilant.clientWidth}px;height:${Math.max(0, bas - cadre.top)}px`;
    fantome.style.cssText = `position:absolute;left:${position.gauche}px;width:${position.largeur}px;top:${haut - defilement}px;height:${position.hauteur}px`;
    couche.dataset.filFantome = "";
    couche.append(fantome);
    hote.append(couche);
    const sortie = fantome.animate(
      [
        { opacity: opacite, transform: "none" },
        { opacity: 0, transform: "translateY(-4px)" },
      ],
      { duration: DUREE_SORTIE_MS, easing: "ease-out", fill: "forwards" },
    );
    const retirer = () => couche.remove();
    sortie.finished.then(retirer, retirer);
  };

  const reprendre = () => {
    clearTimeout(releveDiffere);
    perimees = false;
    positions = relever();
    defilement = defilant.scrollTop;
    hauteurContenu = defilant.scrollHeight;
  };

  const revelation = creerRevelation(defilant);
  const suivi = suivreEnDouceur(defilant, revelation);

  const suivre = (mutations: ReadonlyArray<MutationRecord>) => {
    if (mutations.length > 0 && mutations.every(revelation.vientDeMoi)) return;
    const etat = lireEtat();
    revelation.suivre(etat);
    if (!etat.anime) {
      // Hors d'un tour, mesurer à chaque rendu ralentirait le défilement pour rien.
      clearTimeout(releveDiffere);
      releveDiffere = setTimeout(reprendre, 150);
      perimees ||= etat.calme === true;
      return;
    }
    if (perimees) {
      reprendre();
      return;
    }
    clearTimeout(releveDiffere);
    const suivantes = relever();
    const defilementActuel = defilant.scrollTop;
    const hauteurActuelle = defilant.scrollHeight;
    const vue = defilant.clientHeight;
    const visible = (haut: number, hauteur: number, base: number) =>
      haut + hauteur > base && haut < base + vue;
    const maintenant = performance.now();

    let departs = 0;
    for (const [cle, position] of positions) {
      if (cle.includes("\0") || suivantes.has(cle) || etat.ids.has(cle)) continue;
      if (!visible(position.haut, position.hauteur, defilement)) continue;
      const haut = position.haut + decalageEnCours(position.mobile);
      laisserPartir(position, haut, opaciteEnCours(position.mobile));
      departs += 1;
    }
    if (departs > 0) dernierRepli = maintenant;

    // Les entrées attendent que les lignes qu'elles poussent leur aient fait de la place.
    const entrees: HTMLElement[] = [];
    const reprises = new Set<string>();
    const remplacees = new Set<string>();
    let pousse = false;

    for (const [cle, avant] of positions) {
      const separateur = cle.indexOf("\0");
      if (separateur === -1) continue;
      const ligne = cle.slice(0, separateur);
      const ligneAvant = positions.get(ligne);
      const apres = suivantes.get(cle);
      if (!ligneAvant || !suivantes.has(ligne) || apres?.element === avant.element) continue;
      const haut =
        ligneAvant.haut +
        decalageEnCours(ligneAvant.mobile) +
        avant.haut +
        decalageEnCours(avant.mobile);
      const opacite = opaciteEnCours(avant.mobile);

      // La pensée affichée au-dessus de l'outil devient une ligne à elle : même texte, même place.
      const heritiere = avant.contenu === undefined ? undefined : suivantes.get(avant.contenu);
      if (!apres && heritiere && avant.contenu !== undefined && !positions.has(avant.contenu)) {
        const depuis = ligneAvant.haut + decalageEnCours(ligneAvant.mobile) - heritiere.haut;
        glisser(heritiere.mobile, depuis + decalageEnCours(avant.mobile));
        apparaitre(heritiere.mobile, 0, opacite);
        reprises.add(avant.contenu);
        continue;
      }
      if (apres && apres.contenu === avant.contenu) {
        glisser(apres.mobile, avant.haut + decalageEnCours(avant.mobile) - apres.haut);
        apparaitre(apres.mobile, 0, opacite);
        continue;
      }
      laisserPartir(avant, haut, opacite);
      if (!apres) continue;
      if (avant.element.dataset.mouvement === "outil") remplacees.add(ligne);
      entrer(apres.mobile, 60);
    }

    for (const [cle, position] of suivantes) {
      const avant = positions.get(cle);
      const separateur = cle.indexOf("\0");
      if (separateur !== -1) {
        if (!positions.has(cle.slice(0, separateur))) continue;
        if (!avant) entrees.push(position.mobile);
        else if (
          avant.element === position.element &&
          Math.abs(position.haut - avant.haut) >= 0.5
        ) {
          pousse ||= position.haut > avant.haut;
          glisser(position.mobile, avant.haut - position.haut + decalageEnCours(avant.mobile));
        }
        continue;
      }
      if (!avant) {
        const arrivee = etat.arrivees.get(cle);
        if (reprises.has(cle) || arrivee === undefined) continue;
        if (maintenant - arrivee >= DELAI_MONTAGE_MS) continue;
        const depart = departDeLAccueil();
        if (depart && position.element.dataset.timelineRowKind === "message") {
          // Le premier message part de la zone de saisie et monte pendant qu'elle descend.
          const zone = defilant.getBoundingClientRect().top - defilementActuel;
          const glisse = glisser(
            position.mobile,
            depart.haut - position.hauteur - zone - position.haut,
            { duration: DUREE_ACCUEIL_MS, easing: COURBE_ACCUEIL },
          );
          if (glisse) glisse.currentTime = maintenant - depart.quand;
          continue;
        }
        entrees.push(position.mobile);
        continue;
      }
      const deplacement = deplacementVisible({
        contenu: position.haut - avant.haut,
        defilement: defilementActuel - defilement,
        contenuRetreci: hauteurActuelle < hauteurContenu - 0.5,
      });
      if (remplacees.has(cle)) {
        glisser(position.mobile, 0);
        continue;
      }
      if (Math.abs(deplacement) < 0.5 || Math.abs(deplacement) > vue) continue;
      if (
        !visible(avant.haut, avant.hauteur, defilement) &&
        !visible(position.haut, position.hauteur, defilementActuel)
      ) {
        continue;
      }
      pousse ||= deplacement > 0;
      // Une ligne qui remonte laisse d'abord s'effacer celles qu'elle va recouvrir.
      const delay = deplacement < 0 && departs > 0 ? 80 : 0;
      glisser(position.mobile, decalageEnCours(avant.mobile) - deplacement, {
        duration: DUREE_GLISSE_MS,
        easing: COURBE,
        delay,
      });
    }
    const attente = departDeLAccueil() ? 160 : pousse ? 90 : departs > 0 ? 60 : 0;
    for (const element of entrees) entrer(element, attente);
    positions = suivantes;
    defilement = defilementActuel;
    hauteurContenu = hauteurActuelle;
  };

  let dernierGeste = Number.NEGATIVE_INFINITY;
  const surGeste = (evenement: Event) => {
    if (evenement instanceof PointerEvent && evenement.buttons === 0) return;
    dernierGeste = performance.now();
  };
  // Quand le tour se replie, la liste recale son défilement par à-coups : ils sont absorbés.
  const surDefilement = () => {
    const saut = defilant.scrollTop - defilement;
    defilement = defilant.scrollTop;
    const maintenant = performance.now();
    if (suivi.actif()) return;
    if (maintenant - dernierRepli > RECALAGE_MS || maintenant - dernierGeste < 500) return;
    const vue = defilant.clientHeight;
    if (Math.abs(saut) < 0.5 || Math.abs(saut) > vue) return;
    for (const [cle, { mobile, haut, hauteur }] of positions) {
      if (cle.includes("\0") || haut + hauteur < defilement - vue || haut > defilement + 2 * vue) {
        continue;
      }
      glisser(mobile, decalageEnCours(mobile) + saut);
    }
  };
  const gestes = ["wheel", "touchmove", "pointerdown", "pointermove", "keydown"] as const;
  for (const geste of gestes) {
    window.addEventListener(geste, surGeste, { capture: true, passive: true });
  }
  const observateur = new MutationObserver(suivre);
  observateur.observe(defilant, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["style", "data-timeline-row-id"],
  });
  defilant.addEventListener("scroll", surDefilement, { passive: true });
  suivre([]);
  /** La liste sert à toutes les conversations : rien de la précédente ne doit s'animer. */
  const oublier = () => {
    for (const { mobile } of positions.values()) {
      glisser(mobile, 0);
      apparaitre(mobile, 0, 1);
    }
    for (const fantome of defilant.parentElement?.querySelectorAll("[data-fil-fantome]") ?? []) {
      fantome.remove();
    }
    suivi.stopper();
    revelation.oublier();
    positions = new Map();
    dernierRepli = Number.NEGATIVE_INFINITY;
    perimees = true;
  };
  const arreter = () => {
    clearTimeout(releveDiffere);
    suivi.arreter();
    revelation.arreter();
    observateur.disconnect();
    defilant.removeEventListener("scroll", surDefilement);
    for (const geste of gestes) window.removeEventListener(geste, surGeste, { capture: true });
  };
  return { arreter, oublier };
}
