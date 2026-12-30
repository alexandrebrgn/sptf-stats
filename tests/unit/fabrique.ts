import type { FichierLu } from "@/lib/spotify/types";
import { lireContenu } from "@/lib/spotify/lire";

const MAINTENANT = Date.UTC(2027, 0, 1) / 1000;
export type Brute = Record<string, unknown>;

export const ligne = (ts: string, titre = "Tandem", ms = 192_000, plus: Brute = {}): Brute => ({
  ts,
  platform: "android",
  ms_played: ms,
  conn_country: "FR",
  ip_addr: "203.0.113.7",
  master_metadata_track_name: titre,
  master_metadata_album_artist_name: "Artiste",
  master_metadata_album_album_name: "Album",
  spotify_track_uri: `spotify:track:${titre}`,
  ...plus,
});

/** Une écoute par jour, à heure fixe. */
export const jours = (debut: string, n: number, titre = "Tandem", heure = 12): Brute[] =>
  Array.from({ length: n }, (_, i) =>
    ligne(new Date(Date.parse(`${debut}T00:00:00Z`) + i * 86_400_000 + heure * 3_600_000).toISOString().replace(".000", ""), titre),
  );

let compteur = 0;
export function fichier(nom: string, lignes: Brute[] | string): FichierLu {
  const texte = typeof lignes === "string" ? lignes : JSON.stringify(lignes);
  return { ...lireContenu(nom, texte, MAINTENANT), cle: `f${compteur++}`, nom, modifieLe: null, empreinte: texte } as FichierLu;
}
