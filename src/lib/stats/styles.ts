import donnees from "@/data/genres-artistes.json";
import { cleArtiste } from "@/lib/spotify/nettoyage";

export const STYLES: readonly string[] = donnees.genres;
export const A_CLASSER = "À classer";
/** Style choisi par la personne pour un artiste, par clé d'artiste. */
export type Corrections = Record<string, string>;

const CONNUS = new Map(Object.entries(donnees.artistes as Record<string, string>).map(([nom, style]) => [cleArtiste(nom), style]));
export const styleDe = (cle: string, corrections: Corrections) =>
  (Object.hasOwn(corrections, cle) ? corrections[cle] : CONNUS.get(cle)) ?? A_CLASSER;
