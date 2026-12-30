import { unzipSync } from "fflate";
import { REGLAGES } from "@/lib/reglages";
import { estJson, estVideo, estZip } from "./lire";
import type { Raison } from "./types";

export type Entree = { nom: string; modifieLe: number | null } & (
  | { octets: Uint8Array }
  | { etat: "ignore" | "refuse"; raison: Raison }
);

/** Ouvre un zip sans dépasser les limites. Les tailles annoncées bornent la mémoire utilisée. */
export function ouvrirArchive(archive: Uint8Array): Entree[] | null {
  const refus: Entree[] = [];
  let total = 0;
  let nombre = 0;
  try {
    const fichiers = unzipSync(archive, {
      filter: ({ name, originalSize }) => {
        if (name.endsWith("/") || /(^|\/)(__MACOSX\/|\._)/.test(name)) return false;
        const refuser = (etat: "ignore" | "refuse", raison: Raison) => {
          refus.push({ nom: name, modifieLe: null, etat, raison });
          return false;
        };
        if (estZip(name)) return refuser("refuse", "archive-imbriquee");
        if (!estJson(name)) return refuser("ignore", "autre");
        if (estVideo(name)) return refuser("ignore", "video");
        total += originalSize;
        if (
          originalSize > REGLAGES.fichierMaxOctets ||
          total > REGLAGES.archiveMaxOctets ||
          ++nombre > REGLAGES.archiveMaxFichiers
        )
          return refuser("refuse", "trop-gros");
        return true;
      },
    });
    return [...Object.entries(fichiers).map(([nom, octets]) => ({ nom, modifieLe: null, octets })), ...refus];
  } catch {
    return null;
  }
}
