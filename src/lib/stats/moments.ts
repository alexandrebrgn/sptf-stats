import type { Historique } from "@/lib/historique/historique";
import { filtrer } from "@/lib/historique/historique";
import type { Fuseau } from "@/lib/spotify/dates";
import { classer, type Ligne } from "./classement";

export type Moments = {
  /** Écoutes par jour de la semaine (lundi = 0) puis par heure. */
  grille: number[][];
  jourRecord: { jour: number; ecoutes: number; ms: number };
  /** Plus longue suite de jours avec musique. */
  serie: { debut: number; fin: number; jours: number };
  /** Titre le plus écouté en une seule journée. */
  boucle: { jour: number; ecoutes: number; titre: Ligne };
  nuit: number;
  pays: { code: string; ecoutes: number }[];
};

export function calculerMoments(h: Historique, plateformes: readonly string[], fuseau: Fuseau): Moments | null {
  const positions = filtrer(h, plateformes);
  if (!positions.length) return null;
  const grille = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  const jours = new Map<number, { ecoutes: number; ms: number }>();
  const pays = new Map<string, number>();
  const parJourEtTitre = new Map<string, number[]>();
  let boucle = { jour: 0, ks: [] as number[] };
  for (const k of positions) {
    const j = fuseau.jour(h.t[k]);
    // Le 1er janvier 1970 était un jeudi.
    grille[(((j + 3) % 7) + 7) % 7][fuseau.heure(h.t[k])]++;
    const cumul = jours.get(j) ?? { ecoutes: 0, ms: 0 };
    jours.set(j, { ecoutes: cumul.ecoutes + 1, ms: cumul.ms + h.ms[k] });
    const code = h.listePays[h.pays[k]];
    pays.set(code, (pays.get(code) ?? 0) + 1);
    const cle = `${j}/${h.titreDe[h.version[k]]}`;
    const ks = parJourEtTitre.get(cle) ?? [];
    ks.push(k);
    parJourEtTitre.set(cle, ks);
    if (ks.length > boucle.ks.length) boucle = { jour: j, ks };
  }
  const [jour, record] = [...jours].reduce((a, b) => (b[1].ecoutes > a[1].ecoutes ? b : a));
  let serie = { debut: jour, fin: jour, jours: 0 };
  let debut = NaN;
  let veille = NaN;
  for (const j of jours.keys()) {
    if (j !== veille + 1) debut = j;
    veille = j;
    if (j - debut + 1 > serie.jours) serie = { debut, fin: j, jours: j - debut + 1 };
  }
  return {
    grille,
    jourRecord: { jour, ...record },
    serie,
    boucle: { jour: boucle.jour, ecoutes: boucle.ks.length, titre: classer(h, boucle.ks, fuseau, "titre")[0] },
    nuit: grille.reduce((s, heures) => s + heures.slice(0, 6).reduce((a, b) => a + b, 0), 0),
    pays: [...pays].map(([code, ecoutes]) => ({ code, ecoutes })).sort((a, b) => b.ecoutes - a.ecoutes),
  };
}
