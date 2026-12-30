import type { Historique } from "@/lib/historique/historique";
import type { Fuseau } from "@/lib/spotify/dates";
import { cleAlbum, cleArtiste, nettoyerAlbum, nettoyerTitre } from "@/lib/spotify/nettoyage";

export type Genre = "titre" | "artiste" | "album";
export type Tri = "ecoutes" | "temps";

export type Ligne = {
  cle: string;
  nom: string;
  /** Artiste du titre ou de l'album, vide pour un artiste. */
  artiste: string;
  /** Identifiant de la version la plus écoutée. */
  id: string;
  ecoutes: number;
  jours: number;
  ms: number;
  derniere: number;
};

/** Valeur la plus fréquente ; à égalité, la première rencontrée. */
function plusFrequent(compte: Map<string, number>): string {
  let meilleur = "";
  let max = 0;
  for (const [valeur, n] of compte) if (n > max) [meilleur, max] = [valeur, n];
  return meilleur;
}

type Groupes = {
  groupe: Int32Array;
  cles: string[];
  /** Nom affiché de chaque version, nettoyé. */
  noms: string[];
};
/** L'historique ne change jamais une fois construit : ses groupes se calculent une seule fois. */
const cache = new WeakMap<Historique, Partial<Record<Genre, Groupes>>>();

/** Numéro de groupe de chaque version : titre fusionné, artiste ou album. */
export function grouper(h: Historique, genre: Genre): Groupes {
  let connus = cache.get(h);
  if (!connus) cache.set(h, (connus = {}));
  return (connus[genre] ??= calculerGroupes(h, genre));
}

function calculerGroupes(h: Historique, genre: Genre): Groupes {
  const positions = new Map<string, number>();
  const groupe = Int32Array.from(h.versions, ([, , artiste, album], v) => {
    const cle =
      genre === "titre" ? String(h.titreDe[v]) : genre === "artiste" ? cleArtiste(artiste) : cleAlbum(album, artiste);
    let g = positions.get(cle);
    if (g === undefined) positions.set(cle, (g = positions.size));
    return g;
  });
  const noms = h.versions.map(([, titre, artiste, album]) =>
    genre === "titre" ? nettoyerTitre(titre) : genre === "artiste" ? artiste : nettoyerAlbum(album),
  );
  return { groupe, cles: [...positions.keys()], noms };
}

/** Écoutes, puis jours d'écoute, puis écoute la plus récente. */
export function comparer(tri: Tri) {
  return (a: Ligne, b: Ligne) =>
    (tri === "temps" ? b.ms - a.ms : 0) ||
    b.ecoutes - a.ecoutes ||
    b.jours - a.jours ||
    b.derniere - a.derniere ||
    a.nom.localeCompare(b.nom);
}

export function classer(
  h: Historique,
  positions: ArrayLike<number>,
  fuseau: Fuseau,
  genre: Genre,
  tri: Tri = "ecoutes",
): Ligne[] {
  const { groupe, cles, noms: nomsDe } = grouper(h, genre);
  type Cumul = { g: number; ecoutes: number; jours: Set<number>; ms: number; derniere: number; versions: Map<number, number> };
  const cumuls = new Map<number, Cumul>();
  for (let i = 0; i < positions.length; i++) {
    const k = positions[i];
    const v = h.version[k];
    const g = groupe[v];
    let c = cumuls.get(g);
    if (!c) cumuls.set(g, (c = { g, ecoutes: 0, jours: new Set(), ms: 0, derniere: 0, versions: new Map() }));
    c.ecoutes++;
    c.jours.add(fuseau.jour(h.t[k]));
    c.ms += h.ms[k];
    c.derniere = Math.max(c.derniere, h.t[k]);
    c.versions.set(v, (c.versions.get(v) ?? 0) + 1);
  }
  return [...cumuls.values()]
    .map((c) => {
      const noms = new Map<string, number>();
      const artistes = new Map<string, number>();
      const ids = new Map<string, number>();
      const ajouter = (m: Map<string, number>, s: string, n: number) => m.set(s, (m.get(s) ?? 0) + n);
      for (const [v, n] of c.versions) {
        const [id, , artiste] = h.versions[v];
        ajouter(noms, nomsDe[v], n);
        ajouter(artistes, artiste, n);
        ajouter(ids, id, n);
      }
      return {
        cle: cles[c.g],
        nom: plusFrequent(noms),
        artiste: genre === "artiste" ? "" : plusFrequent(artistes),
        id: plusFrequent(ids),
        ecoutes: c.ecoutes,
        jours: c.jours.size,
        ms: c.ms,
        derniere: c.derniere,
      };
    })
    .sort(comparer(tri));
}
