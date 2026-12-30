import type { Historique } from "@/lib/historique/historique";
import { filtrer } from "@/lib/historique/historique";
import { REGLAGES } from "@/lib/reglages";
import { type Fuseau, moisDe, moisEntre } from "@/lib/spotify/dates";
import { classer, type Ligne } from "./classement";

export type Niveau = "strict" | "equilibre" | "large";
export type Rayon = "disparus" | "favoris";

export type Retrouve = Ligne & {
  pic: number;
  joursPic: number;
  /** Premier et dernier jour du pic. */
  debutPic: number;
  finPic: number;
  apres: number;
  /** Dernière écoute, toutes plateformes : jour. */
  derniereToutes: number;
  /** Passages de moins de 30 s dans les 60 jours après le pic. */
  zappes: number;
  /** Assez de passages pour parler de lassitude. */
  zappe: boolean;
  score: number;
  mois: { mois: string; ecoutes: number }[];
};
export type Redecouverte = { disparus: Retrouve[]; favoris: Retrouve[]; totalMax: number };

const JOUR = 86_400;
const FENETRE = 30;
const APRES_PIC = 60 * JOUR;
const borner = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));

/**
 * Lassitude, calibrée sur l'export de référence : 6 titres retrouvés sur 31.
 * En dessous de 4 passages, ce sont surtout des titres sautés par hasard.
 */
const LASSITUDE = { zappesMin: 4, partDuPic: 0.4, facteur: 0.8 };

const NIVEAUX: Record<Niveau, { concentrationMin: number; resteMax: number }> = {
  strict: { concentrationMin: 0.75, resteMax: 0.1 },
  equilibre: { concentrationMin: 0.6, resteMax: 0.25 },
  large: { concentrationMin: 0.5, resteMax: 0.5 },
};

/** Les deux seuils qui s'adaptent au volume d'écoute de chacun. */
export function seuilsAdaptes(totaux: readonly number[], n: number) {
  const tries = [...totaux].sort((a, b) => a - b);
  const p95 = tries[Math.max(0, Math.ceil(tries.length * 0.95) - 1)] ?? 0;
  return { totalMax: borner(p95, 15, 40), silenceActifMin: borner(Math.round(n * 0.04), 150, 1500) };
}

/** Score avant la lassitude. */
export const scoreBrut = (r: Pick<Retrouve, "pic" | "joursPic" | "ecoutes" | "apres">) =>
  Math.sqrt(r.pic) * (r.pic / r.ecoutes) * (1 - r.apres / r.pic) * Math.min(1, r.joursPic / 6);

/** Fenêtre de 30 jours calendaires la plus écoutée ; à égalité, la première. */
function trouverPic(jours: readonly number[]) {
  let [debut, fin] = [0, 0];
  for (let i = 0, j = 0; i < jours.length; i++) {
    while (j < jours.length && jours[j] < jours[i] + FENETRE) j++;
    if (j - i > fin - debut) [debut, fin] = [i, j];
  }
  return { debut, fin };
}

export function redecouvrir(h: Historique, plateformes: readonly string[], fuseau: Fuseau, niveau: Niveau = "equilibre"): Redecouverte {
  const positions = filtrer(h, plateformes);
  if (!positions.length) return { disparus: [], favoris: [], totalMax: 15 };
  const parTitre = new Map<number, number[]>();
  for (const k of positions) {
    const g = h.titreDe[h.version[k]];
    const l = parTitre.get(g);
    if (l) l.push(k);
    else parTitre.set(g, [k]);
  }
  // Un titre encore joué ailleurs n'a pas disparu : cette vérification ignore le choix des plateformes.
  const derniereToutes = new Map<number, number>();
  const courts = new Map<number, number[]>();
  const choisies = h.plateformes.map((p) => plateformes.includes(p));
  for (let k = 0; k < h.t.length; k++) {
    const g = h.titreDe[h.version[k]];
    if (h.ms[k] >= REGLAGES.ecouteMinMs) derniereToutes.set(g, h.t[k]);
    else if (choisies[h.plateforme[k]]) {
      const l = courts.get(g);
      if (l) l.push(h.t[k]);
      else courts.set(g, [h.t[k]]);
    }
  }
  /** Écoutes sur les plateformes choisies, tous titres confondus, après l'instant t. */
  const depuis = (t: number) => {
    let [bas, haut] = [0, positions.length];
    while (bas < haut) {
      const m = (bas + haut) >> 1;
      if (h.t[positions[m]] <= t) bas = m + 1;
      else haut = m;
    }
    return positions.length - bas;
  };

  const { totalMax, silenceActifMin } = seuilsAdaptes([...parTitre.values()].map((l) => l.length), positions.length);
  const { concentrationMin, resteMax } = NIVEAUX[niveau];
  const finHistorique = h.t[h.t.length - 1];
  const disparus: Retrouve[] = [];
  const favoris: Retrouve[] = [];

  for (const [g, ks] of parTitre) {
    const total = ks.length;
    if (total < 6) continue;
    const derniere = derniereToutes.get(g)!;
    if ((finHistorique - derniere) / JOUR < 180 || depuis(derniere) < silenceActifMin) continue;
    const t = ks.map((k) => h.t[k]);
    const jours = t.map(fuseau.jour);
    const { debut, fin } = trouverPic(jours);
    const pic = fin - debut;
    const joursPic = new Set(jours.slice(debut, fin)).size;
    const concentration = pic / total;
    const apres = total - fin;
    const reste = apres / pic;
    const favori = total > totalMax;
    if (!favori && (pic < 6 || joursPic < 3 || concentration < concentrationMin || reste > resteMax)) continue;

    const finPicT = t[fin - 1];
    const zappes = (courts.get(g) ?? []).filter((x) => x > finPicT && x <= finPicT + APRES_PIC).length;
    const zappe = zappes >= LASSITUDE.zappesMin && zappes / pic >= LASSITUDE.partDuPic;
    const [premier, dernier] = [fuseau.jour(t[0]), fuseau.jour(t[total - 1])];
    const mois = moisEntre(premier, dernier).map((m) => ({ mois: m, ecoutes: 0 }));
    const rang = new Map(mois.map((m, i) => [m.mois, i]));
    for (const x of t) mois[rang.get(moisDe(fuseau.jour(x)))!].ecoutes++;
    (favori ? favoris : disparus).push({
      ...classer(h, ks, fuseau, "titre")[0],
      pic,
      joursPic,
      debutPic: fuseau.jour(t[debut]),
      finPic: fuseau.jour(finPicT),
      apres,
      derniereToutes: fuseau.jour(derniere),
      zappes,
      zappe,
      score: scoreBrut({ pic, joursPic, ecoutes: total, apres }) * (zappe ? LASSITUDE.facteur : 1),
      mois,
    });
  }
  const anciennete = (a: Retrouve, b: Retrouve) => a.derniere - b.derniere;
  disparus.sort((a, b) => b.score - a.score || b.pic - a.pic || b.ecoutes - a.ecoutes || anciennete(a, b));
  favoris.sort((a, b) => b.ecoutes - a.ecoutes || b.pic - a.pic || anciennete(a, b));
  return { disparus, favoris, totalMax };
}
