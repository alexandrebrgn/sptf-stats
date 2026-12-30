import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { lireContenu } from "@/lib/spotify/lire";
import type { FichierValide } from "@/lib/spotify/types";

/** Export personnel, en lecture seule. Absent sur les autres machines : les tests sont alors ignorés. */
const DOSSIER =
  process.env.EXPORT_REEL ?? join(homedir(), "Downloads/my_spotify_data/Spotify Extended Streaming History");
export const exportPresent = existsSync(DOSSIER);

export function chargerExport(): FichierValide[] {
  return readdirSync(DOSSIER)
    .filter((n) => /audio.*\.json$/i.test(n))
    .sort()
    .map((nom) => {
      const lu = lireContenu(nom, readFileSync(join(DOSSIER, nom), "utf8"), Date.now() / 1000);
      if (lu.etat !== "valide") throw new Error(`${nom} n'est pas lisible`);
      return { ...lu, cle: nom, nom, modifieLe: null, empreinte: nom };
    });
}
