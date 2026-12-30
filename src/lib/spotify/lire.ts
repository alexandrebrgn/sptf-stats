import { REGLAGES } from "@/lib/reglages";
import type { Ecoute, Raison } from "./types";

export type Lecture =
  | { etat: "valide"; ecoutes: Ecoute[]; lues: number; invalides: number; datesImpossibles: number }
  | { etat: "ignore" | "refuse"; raison: Raison };

const PREFIXE = "spotify:track:";
const objet = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const texte = (x: unknown) => (typeof x === "string" ? x : "");

export const estVideo = (nom: string) => /streaming_history_video/i.test(nom);
export const estJson = (nom: string) => /\.json$/i.test(nom);
export const estZip = (nom: string) => /\.zip$/i.test(nom);

/** Lit le contenu d'un fichier. Tout se décide sur le contenu, sauf la vidéo qui a le même format que l'audio. */
export function lireContenu(nom: string, contenu: string, maintenant: number): Lecture {
  if (!contenu.trim()) return { etat: "ignore", raison: "vide" };
  let donnees: unknown;
  try {
    donnees = JSON.parse(contenu.replace(/^\uFEFF/, ""));
  } catch {
    return { etat: "refuse", raison: "illisible" };
  }
  if (Array.isArray(donnees) && donnees.length === 0) return { etat: "ignore", raison: "vide" };
  if (!Array.isArray(donnees)) return { etat: "ignore", raison: "autre" };

  const apercu = donnees.filter(objet).slice(0, 50);
  const etendu = apercu.some((l) => "ts" in l && "ms_played" in l);
  if (!etendu) {
    const court = apercu.some((l) => "endTime" in l && "msPlayed" in l);
    return court ? { etat: "refuse", raison: "court" } : { etat: "ignore", raison: "autre" };
  }
  if (estVideo(nom)) return { etat: "ignore", raison: "video" };

  const limite = maintenant + REGLAGES.margeFutur;
  // Une même chaîne est répétée des milliers de fois : on n'en garde qu'un exemplaire en mémoire.
  const uniques = new Map<string, string>();
  const partager = (s: string) => {
    const deja = uniques.get(s);
    if (deja !== undefined) return deja;
    uniques.set(s, s);
    return s;
  };

  const ecoutes: Ecoute[] = [];
  let invalides = 0;
  let datesImpossibles = 0;
  for (const l of donnees) {
    if (!objet(l) || typeof l.ts !== "string" || typeof l.ms_played !== "number" || !(l.ms_played >= 0)) {
      invalides++;
      continue;
    }
    const t = Math.floor(Date.parse(l.ts) / 1000);
    if (!Number.isFinite(t)) {
      invalides++;
      continue;
    }
    if (t < REGLAGES.dateMin || t > limite) {
      invalides++;
      datesImpossibles++;
      continue;
    }
    const uri = texte(l.spotify_track_uri);
    ecoutes.push({
      t,
      ms: l.ms_played,
      id: partager(uri.startsWith(PREFIXE) ? uri.slice(PREFIXE.length) : uri),
      titre: typeof l.master_metadata_track_name === "string" ? partager(l.master_metadata_track_name) : null,
      artiste: partager(texte(l.master_metadata_album_artist_name)),
      album: partager(texte(l.master_metadata_album_album_name)),
      plateforme: partager(texte(l.platform)),
      pays: partager(texte(l.conn_country)),
    });
  }
  if (!ecoutes.length) return { etat: "refuse", raison: "sans-ligne-valable" };
  return { etat: "valide", ecoutes, lues: donnees.length, invalides, datesImpossibles };
}
