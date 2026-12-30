import alias from "@/data/alias.json";

/**
 * Compatibilité Unicode, minuscules, et une seule forme d'apostrophe. Rien de plus :
 * supprimer les caractères non latins confondrait tous les titres japonais ou chinois.
 */
export const normaliser = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[’‘]/g, "'");

/** Mentions qui désignent la même musique. Vérifiées titre par titre avec la première version du site. */
const MENTION = [
  String.raw`(?:digital(?:ly)?\s+)?remaster(?:ed)?(?:\s+version)?`,
  "remasterisée?",
  "(?:radio|single) (?:edit|mix)",
  "edit(?: version)?",
  "(?:single|album|original) version",
  "version originale",
  "original mix",
  String.raw`mono(?:\s+version)?`,
  String.raw`stereo(?:\s+version)?`,
].join("|");
const UNE = String.raw`(?:\d{4}\s+)?(?:${MENTION})(?:\s+\d{4})?`;
// « Single Version / Mono », « Mono / Remastered »
const SUITE = String.raw`(?:${UNE})(?:\s*/\s*(?:${UNE}))*`;
const FIN = new RegExp(String.raw`\s*(?:\s-\s+${SUITE}|\(${SUITE}\)|\[${SUITE}\])\s*$`, "i");

/** Retire en fin de titre les mentions qui ne changent pas la musique. Live, Remix, Demo… restent. */
export function nettoyerTitre(titre: string): string {
  let s = titre.trim();
  for (;;) {
    const suite = s.replace(FIN, "").trim();
    if (!suite || suite === s) return s;
    s = suite;
  }
}

export function nettoyerAlbum(album: string): string {
  const s = album.replace(/\s*[([][^()[\]]*remaster[^()[\]]*[)\]]\s*$/i, "").trim();
  return s || album;
}

const ARTISTES = new Map(Object.entries(alias.artistes).map(([de, vers]) => [normaliser(de), normaliser(vers)]));
const TITRES = new Map(
  alias.titres.map((a) => [`${normaliser(a.artiste)}\n${normaliser(a.de)}`, normaliser(a.vers)]),
);

export function cleArtiste(artiste: string): string {
  const n = normaliser(artiste);
  return ARTISTES.get(n) ?? n;
}

export function cleTitre(titre: string, artiste: string): string {
  const a = cleArtiste(artiste);
  const t = normaliser(nettoyerTitre(titre));
  return `${a}\n${TITRES.get(`${a}\n${t}`) ?? t}`;
}

export const cleAlbum = (album: string, artiste: string) =>
  `${cleArtiste(artiste)}\n${normaliser(nettoyerAlbum(album))}`;
