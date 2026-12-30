import type { Historique } from "@/lib/historique/historique";
import { filtrer } from "@/lib/historique/historique";
import { type Fuseau, moisDe, moisEntre } from "@/lib/spotify/dates";
import { cleArtiste } from "@/lib/spotify/nettoyage";
import { classer, type Genre, grouper, type Ligne } from "./classement";

export type Fiche = {
  genre: Genre;
  ligne: Ligne;
  rang: number;
  /** Jours depuis 1970. */
  premiere: number;
  derniere: number;
  /** Du début à la fin de l'historique, mois vides compris. */
  mois: { mois: string; ecoutes: number }[];
  titres: Ligne[];
  albums: Ligne[];
  /** Clé de la fiche de l'artiste. */
  cleArtiste: string;
};

/** Référence stable d'une ligne : elle ne change pas d'un import à l'autre, contrairement au numéro de titre. */
export const referenceDe = (genre: Genre, l: Ligne) => (genre === "titre" ? l.id : l.cle);

export function calculerFiche(h: Historique, plateformes: readonly string[], fuseau: Fuseau, genre: Genre, reference: string): Fiche | null {
  const positions = filtrer(h, plateformes);
  const { groupe, cles } = grouper(h, genre);
  const version = genre === "titre" ? h.versions.findIndex(([id]) => id === reference) : -1;
  const cle = genre === "titre" ? (version < 0 ? null : String(h.titreDe[version])) : reference;
  const g = cle === null ? -1 : cles.indexOf(cle);
  if (g < 0) return null;
  const siennes = positions.filter((k) => groupe[h.version[k]] === g);
  if (!siennes.length) return null;

  const classement = classer(h, positions, fuseau, genre);
  const rang = classement.findIndex((l) => l.cle === cle);
  const ligne = classement[rang];
  const mois = moisEntre(fuseau.jour(h.t[0]), fuseau.jour(h.t[h.t.length - 1])).map((m) => ({ mois: m, ecoutes: 0 }));
  const indice = new Map(mois.map((m, i) => [m.mois, i]));
  for (const k of siennes) mois[indice.get(moisDe(fuseau.jour(h.t[k])))!].ecoutes++;

  const artiste = cleArtiste(genre === "artiste" ? ligne.nom : ligne.artiste);
  // Pour un titre : les autres titres du même artiste. Sinon : les titres de l'artiste ou de l'album.
  const liees = genre === "titre" ? positions.filter((k) => cleArtiste(h.versions[h.version[k]][2]) === artiste) : siennes;
  return {
    genre,
    ligne,
    rang: rang + 1,
    premiere: fuseau.jour(h.t[siennes[0]]),
    derniere: fuseau.jour(h.t[siennes[siennes.length - 1]]),
    mois,
    titres: classer(h, liees, fuseau, "titre").filter((l) => genre !== "titre" || l.cle !== cle).slice(0, 10),
    albums: genre === "album" ? [] : classer(h, siennes, fuseau, "album").slice(0, 10),
    cleArtiste: artiste,
  };
}
