import type { Historique } from "@/lib/historique/historique";
import { filtrer } from "@/lib/historique/historique";
import { type Fuseau, moisDe } from "@/lib/spotify/dates";
import { cleArtiste } from "@/lib/spotify/nettoyage";
import { classer, type Ligne } from "./classement";
import { A_CLASSER, type Corrections, styleDe } from "./styles";
import { PAR_PAGE } from "./tops";

export type Genres = {
  /** Du plus au moins écouté, « À classer » en dernier. */
  styles: { nom: string; ecoutes: number }[];
  total: number;
  /** Part des écoutes dont le style est connu, entre 0 et 1. */
  couverture: number;
};
export type DetailGenre = {
  nom: string;
  ecoutes: number;
  part: number;
  artistes: Ligne[];
  moisRecord: { mois: string; ecoutes: number };
  titres: Ligne[];
  total: number;
  page: number;
  pages: number;
};

const styles = (h: Historique, corrections: Corrections) => h.versions.map(([, , artiste]) => styleDe(cleArtiste(artiste), corrections));

export function calculerGenres(h: Historique, plateformes: readonly string[], corrections: Corrections): Genres {
  const positions = filtrer(h, plateformes);
  const parVersion = styles(h, corrections);
  const comptes = new Map<string, number>();
  for (const k of positions) {
    const s = parVersion[h.version[k]];
    comptes.set(s, (comptes.get(s) ?? 0) + 1);
  }
  const dernier = (s: string) => Number(s === A_CLASSER);
  return {
    styles: [...comptes].map(([nom, ecoutes]) => ({ nom, ecoutes })).sort((a, b) => dernier(a.nom) - dernier(b.nom) || b.ecoutes - a.ecoutes),
    total: positions.length,
    couverture: positions.length ? 1 - (comptes.get(A_CLASSER) ?? 0) / positions.length : 0,
  };
}

export function detaillerGenre(
  h: Historique,
  plateformes: readonly string[],
  fuseau: Fuseau,
  corrections: Corrections,
  nom: string,
  page: number,
): DetailGenre | null {
  const toutes = filtrer(h, plateformes);
  const parVersion = styles(h, corrections);
  const ks = toutes.filter((k) => parVersion[h.version[k]] === nom);
  if (!ks.length) return null;
  const parMois = new Map<string, number>();
  for (const k of ks) {
    const m = moisDe(fuseau.jour(h.t[k]));
    parMois.set(m, (parMois.get(m) ?? 0) + 1);
  }
  const [mois, ecoutes] = [...parMois].reduce((a, b) => (b[1] > a[1] ? b : a));
  const titres = classer(h, ks, fuseau, "titre");
  const pages = Math.ceil(titres.length / PAR_PAGE);
  const p = Math.min(Math.max(1, page), pages);
  return {
    nom,
    ecoutes: ks.length,
    part: ks.length / toutes.length,
    artistes: classer(h, ks, fuseau, "artiste").slice(0, 12),
    moisRecord: { mois, ecoutes },
    titres: titres.slice((p - 1) * PAR_PAGE, p * PAR_PAGE),
    total: titres.length,
    page: p,
    pages,
  };
}
