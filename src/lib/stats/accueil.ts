import type { Historique } from "@/lib/historique/historique";
import { filtrer } from "@/lib/historique/historique";
import { anneeDe, type Fuseau, jourDe, joursDansMois, moisDe, moisEntre } from "@/lib/spotify/dates";
import { classer, type Ligne } from "./classement";

export type StatMois = {
  mois: string;
  ecoutes: number;
  ms: number;
  incomplet: boolean;
  /** Écoutes toutes plateformes confondues, pour repérer un mois vidé par le filtre. */
  toutes: number;
};
export type StatAnnee = { annee: number; ecoutes: number; ms: number; titre: Ligne | null; artiste: Ligne | null };

export type StatsAccueil = {
  ecoutes: number;
  ms: number;
  titres: number;
  jours: number;
  /** Bornes de l'historique entier, toutes plateformes : jours depuis 1970. */
  debut: number;
  fin: number;
  /** Premier jour de `parJour` : le 1er janvier de la première année. */
  origine: number;
  parJour: number[];
  mois: StatMois[];
  moisRecord: number;
  heureRecord: number;
  annees: StatAnnee[];
  topTitres: Ligne[];
  topArtistes: Ligne[];
  topAlbums: Ligne[];
};

const indiceMax = (v: number[]) => v.reduce((m, x, i) => (x > v[m] ? i : m), 0);

export function calculerAccueil(h: Historique, plateformes: readonly string[], fuseau: Fuseau): StatsAccueil | null {
  if (!h.t.length) return null;
  const positions = filtrer(h, plateformes);
  // Les bornes viennent de tout l'historique : décocher une plateforme ne raccourcit pas la frise.
  const debut = fuseau.jour(h.t[0]);
  const fin = fuseau.jour(h.t[h.t.length - 1]);
  const origine = jourDe(anneeDe(debut));
  const parJour = new Array<number>(jourDe(anneeDe(fin) + 1) - origine).fill(0);
  const heures = new Array<number>(24).fill(0);
  const mois: StatMois[] = moisEntre(debut, fin).map((m) => {
    const premier = jourDe(Number(m.slice(0, 4)), Number(m.slice(5)) - 1);
    return { mois: m, ecoutes: 0, ms: 0, toutes: 0, incomplet: debut > premier || fin < premier + joursDansMois(m) - 1 };
  });
  const rangMois = new Map(mois.map((m, i) => [m.mois, i]));
  const moisDuJour = new Map<number, number>();
  const parAnnee = new Map<number, number[]>();
  for (let a = anneeDe(debut); a <= anneeDe(fin); a++) parAnnee.set(a, []);

  const indiceMois = (j: number) => {
    let m = moisDuJour.get(j);
    if (m === undefined) moisDuJour.set(j, (m = rangMois.get(moisDe(j))!));
    return m;
  };
  for (const k of filtrer(h, h.plateformes)) mois[indiceMois(fuseau.jour(h.t[k]))].toutes++;

  let ms = 0;
  for (const k of positions) {
    const j = fuseau.jour(h.t[k]);
    ms += h.ms[k];
    parJour[j - origine]++;
    heures[fuseau.heure(h.t[k])]++;
    const m = indiceMois(j);
    mois[m].ecoutes++;
    mois[m].ms += h.ms[k];
    parAnnee.get(Number(mois[m].mois.slice(0, 4)))!.push(k);
  }

  const titres = classer(h, positions, fuseau, "titre");
  return {
    ecoutes: positions.length,
    ms,
    titres: titres.length,
    jours: parJour.filter(Boolean).length,
    debut,
    fin,
    origine,
    parJour,
    mois,
    moisRecord: indiceMax(mois.map((m) => m.ecoutes)),
    heureRecord: indiceMax(heures),
    annees: [...parAnnee].map(([annee, ks]) => ({
      annee,
      ecoutes: ks.length,
      ms: ks.reduce((s, k) => s + h.ms[k], 0),
      titre: classer(h, ks, fuseau, "titre")[0] ?? null,
      artiste: classer(h, ks, fuseau, "artiste")[0] ?? null,
    })),
    topTitres: titres.slice(0, 10),
    topArtistes: classer(h, positions, fuseau, "artiste").slice(0, 28),
    topAlbums: classer(h, positions, fuseau, "album").slice(0, 10),
  };
}
