import type { EtatFil } from "./mouvementFil";
import { descenteMax, FONDU, vitesseDEcriture } from "./revelationTexte.logic";

const NOMS = ["j3-attente", "j3-fondu-1", "j3-fondu-2", "j3-fondu-3"] as const;
/** Sous la dernière ligne écrite : le reste de l'interligne, ou la marge d'une cellule. */
const MARGE_LIGNE_PX = 6;
/** Seules les dernières réponses peuvent encore grandir. */
const REPONSES_SUIVIES = 3;

interface Ecriture {
  corps: HTMLElement;
  textes: ReadonlyArray<{ readonly noeud: Text; readonly debut: number }>;
  total: number;
  ecrit: number;
  vitesse: number;
  vitesseVoulue: number;
  recuLe: number | null;
  termine: boolean;
  bas: number;
  /** Secondes que la ligne ouverte doit encore durer avant la suivante. */
  dureeLigne: number;
  /** La suivante s'est ouverte trop tôt : la plume attend. */
  pause: number;
}

function lireTextes(corps: HTMLElement) {
  const textes: Array<{ noeud: Text; debut: number }> = [];
  const marche = document.createTreeWalker(corps, NodeFilter.SHOW_TEXT);
  let total = 0;
  for (let noeud = marche.nextNode(); noeud; noeud = marche.nextNode()) {
    if (!(noeud instanceof Text) || noeud.data.length === 0) continue;
    textes.push({ noeud, debut: total });
    total += noeud.data.length;
  }
  return { textes, total };
}

/**
 * Le moteur livre la réponse par paragraphes entiers. Le texte est posé d'un coup, déjà mis en
 * page, puis dévoilé lettre à lettre : rien ne se réaligne et React ne recalcule rien.
 */
export function creerRevelation(defilant: HTMLElement) {
  const ecritures = new Map<string, Ecriture>();
  /** La liste démonte les lignes loin de l'écran : à leur retour, elles sont déjà lues. */
  const dejaVues = new Set<string>();
  const surbrillances = "highlights" in CSS ? NOMS.map(() => new Highlight()) : null;
  let image = 0;
  let quand = 0;
  let reponse: { readonly corps: HTMLElement; readonly haut: number } | null = null;

  const hautDansLeFil = (corps: HTMLElement) =>
    corps.getBoundingClientRect().top + defilant.scrollTop;

  const liberer = (ecriture: Ecriture) => {
    if (!ecriture.corps.hasAttribute("data-revelation")) return;
    ecriture.corps.removeAttribute("data-revelation");
    ecriture.corps.style.maxHeight = "";
  };

  const point = (ecriture: Ecriture, position: number): readonly [Text, number] | null => {
    const { textes } = ecriture;
    let bas = 0;
    let haut = textes.length - 1;
    while (bas < haut) {
      const milieu = Math.ceil((bas + haut) / 2);
      if (textes[milieu]!.debut <= position) bas = milieu;
      else haut = milieu - 1;
    }
    const trouve = textes[bas];
    if (!trouve?.noeud.isConnected) return null;
    const decalage = Math.max(0, position - trouve.debut);
    return [trouve.noeud, Math.min(trouve.noeud.data.length, decalage)];
  };

  const plage = (ecriture: Ecriture, de: number, a: number) => {
    const debut = point(ecriture, Math.max(0, de));
    const fin = point(ecriture, Math.min(ecriture.total, a));
    if (!debut || !fin) return null;
    const range = new Range();
    range.setStart(...debut);
    range.setEnd(...fin);
    return range;
  };

  const peindre = (ecriture: Ecriture) => {
    const plume = Math.floor(ecriture.ecrit);
    const pas = FONDU / 3;
    const bornes = [
      [plume, ecriture.total],
      [plume - pas, plume],
      [plume - 2 * pas, plume - pas],
      [plume - 3 * pas, plume - 2 * pas],
    ] as const;
    bornes.forEach(([de, a], index) => {
      if (a <= 0 || de >= ecriture.total) return;
      const range = plage(ecriture, de, a);
      if (range) surbrillances![index]!.add(range);
    });
    const lettre = plage(ecriture, Math.min(plume, ecriture.total - 1), plume + 1);
    const cadre = lettre?.getBoundingClientRect();
    if (cadre && cadre.height > 0) {
      const bas = cadre.bottom - ecriture.corps.getBoundingClientRect().top + MARGE_LIGNE_PX;
      const descente = Math.ceil(bas) - ecriture.bas;
      if (descente > 0) {
        const vitesse = descenteMax({
          resteHauteur: ecriture.corps.scrollHeight - ecriture.bas,
          termine: ecriture.termine,
        });
        ecriture.pause = Math.max(0, ecriture.dureeLigne);
        ecriture.dureeLigne = ecriture.pause + (ecriture.bas > 0 ? descente / vitesse : 0);
        ecriture.bas += descente;
      }
    }
    const hauteur = plume >= ecriture.total ? "" : `${ecriture.bas}px`;
    if (ecriture.corps.style.maxHeight !== hauteur) ecriture.corps.style.maxHeight = hauteur;
  };

  const peindreTout = () => {
    for (const surbrillance of surbrillances!) surbrillance.clear();
    let reste = false;
    for (const ecriture of ecritures.values()) {
      if (ecriture.ecrit >= ecriture.total + FONDU) liberer(ecriture);
      else {
        reste = true;
        if (!ecriture.corps.hasAttribute("data-revelation")) {
          ecriture.corps.dataset.revelation = "";
        }
        peindre(ecriture);
        reponse = { corps: ecriture.corps, haut: hautDansLeFil(ecriture.corps) };
      }
    }
    if (reste) NOMS.forEach((nom, index) => CSS.highlights.set(nom, surbrillances![index]!));
    else for (const nom of NOMS) CSS.highlights.delete(nom);
    defilant.toggleAttribute("data-ecriture", reste);
    return reste;
  };

  const avancer = (maintenant: number) => {
    const secondes = Math.min(0.1, Math.max(0, maintenant - quand) / 1_000);
    quand = maintenant;
    for (const ecriture of ecritures.values()) {
      if (ecriture.ecrit >= ecriture.total + FONDU) continue;
      ecriture.vitesse +=
        (ecriture.vitesseVoulue - ecriture.vitesse) * (1 - Math.exp(-secondes / 0.12));
      ecriture.pause -= secondes;
      ecriture.dureeLigne -= secondes;
      // Les dernières lettres finissent d'apparaître même pendant l'attente.
      if (ecriture.pause <= 0 || ecriture.ecrit >= ecriture.total) {
        ecriture.ecrit = Math.min(
          ecriture.total + FONDU,
          ecriture.ecrit + ecriture.vitesse * secondes,
        );
      }
    }
    image = peindreTout() ? requestAnimationFrame(avancer) : 0;
  };

  const toutMontrer = () => {
    cancelAnimationFrame(image);
    image = 0;
    for (const ecriture of ecritures.values()) {
      ecriture.ecrit = ecriture.total + FONDU;
      liberer(ecriture);
    }
    for (const nom of NOMS) CSS.highlights?.delete(nom);
    defilant.removeAttribute("data-ecriture");
  };

  const suivre = (etat: EtatFil) => {
    if (!surbrillances) return;
    // En arrière-plan, plus aucune image n'est dessinée : le texte resterait caché.
    if (!etat.anime || document.hidden) {
      if (image !== 0) toutMontrer();
      if (!etat.anime) {
        // Ce qui arrive pendant la pause s'affiche tout de suite : ne pas le cacher à la reprise.
        for (const ecriture of ecritures.values()) ecriture.ecrit = Number.POSITIVE_INFINITY;
        return;
      }
    }
    const maintenant = performance.now();
    const lignes = [...defilant.querySelectorAll<HTMLElement>('[data-message-role="assistant"]')]
      .map((ligne) => ({
        id: ligne.dataset.timelineRowId,
        corps: ligne.querySelector<HTMLElement>(".chat-markdown"),
      }))
      .slice(-REPONSES_SUIVIES);
    let change = false;
    const vues = new Set<string>();
    for (const { id, corps } of lignes) {
      if (id === undefined || !corps) continue;
      vues.add(id);
      const connue = ecritures.get(id);
      const { textes, total } = lireTextes(corps);
      const termine = !corps.hasAttribute("data-streaming");
      if (!connue) {
        const cache = etat.arrivees.has(id) && !dejaVues.has(id) && !document.hidden;
        dejaVues.add(id);
        ecritures.set(id, {
          corps,
          textes,
          total,
          ecrit: cache ? 0 : total + FONDU,
          vitesse: vitesseDEcriture({ reste: total, ecartMs: null, termine }),
          vitesseVoulue: vitesseDEcriture({ reste: total, ecartMs: null, termine }),
          recuLe: maintenant,
          termine,
          bas: 0,
          dureeLigne: 0,
          pause: 0,
        });
        change = true;
        continue;
      }
      if (connue.corps !== corps) {
        liberer(connue);
        connue.corps = corps;
        connue.bas = 0;
      }
      const grandi = total > connue.total;
      if (grandi || termine !== connue.termine) {
        connue.vitesseVoulue = vitesseDEcriture({
          reste: total - connue.ecrit,
          ecartMs: connue.recuLe === null ? null : maintenant - connue.recuLe,
          termine,
        });
        if (grandi) connue.recuLe = maintenant;
        connue.termine = termine;
      }
      connue.textes = textes;
      connue.total = total;
      // La plume ne recule jamais : des lettres déjà nettes pâliraient à chaque paragraphe reçu.
      connue.ecrit = document.hidden ? total + FONDU : Math.min(connue.ecrit, total + FONDU);
      change = true;
    }
    for (const [id, ecriture] of ecritures) {
      if (vues.has(id)) continue;
      liberer(ecriture);
      ecritures.delete(id);
    }
    if (!change || !peindreTout() || image !== 0) return;
    quand = maintenant;
    image = requestAnimationFrame(avancer);
  };

  const surVisibilite = () => {
    if (document.hidden) toutMontrer();
  };
  document.addEventListener("visibilitychange", surVisibilite);

  return {
    enCours: () => image !== 0,
    /** Ce qui précède la réponse a changé de taille depuis la dernière image. */
    repoussee: () => reponse !== null && Math.abs(hautDansLeFil(reponse.corps) - reponse.haut) >= 1,
    suivre,
    oublier: () => {
      toutMontrer();
      ecritures.clear();
      dejaVues.clear();
      reponse = null;
    },
    vientDeMoi: ({ type, target }: MutationRecord) =>
      type === "attributes" && target instanceof HTMLElement && target.matches(".chat-markdown"),
    arreter: () => {
      document.removeEventListener("visibilitychange", surVisibilite);
      toutMontrer();
    },
  };
}
