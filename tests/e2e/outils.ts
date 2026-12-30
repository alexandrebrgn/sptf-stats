import type { Page } from "@playwright/test";

export type Fichier = { name: string; mimeType: string; buffer: Buffer };

/** Historique inventé : une écoute toutes les six heures, sur deux plateformes. */
export function inventer(nom: string, debut: string, jours: number): Fichier {
  const lignes = Array.from({ length: jours * 4 }, (_, i) => ({
    ts: new Date(Date.parse(debut) + i * 6 * 3_600_000).toISOString().replace(".000", ""),
    platform: i % 4 ? "ios" : "cast",
    ms_played: 180_000,
    conn_country: "FR",
    ip_addr: "203.0.113.7",
    master_metadata_track_name: `Titre ${i % 9}`,
    master_metadata_album_artist_name: `Artiste ${i % 7}`,
    master_metadata_album_album_name: `Album ${i % 5}`,
    spotify_track_uri: `spotify:track:t${i % 9}-${i % 7}`,
  }));
  return { name: nom, mimeType: "application/json", buffer: Buffer.from(JSON.stringify(lignes)) };
}

export const deposer = (page: Page, fichiers: Fichier[] | string[]) => page.getByTestId("fichiers").setInputFiles(fichiers);

/** Échoue si la page déborde sur le côté. */
export const largeurDepassee = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
