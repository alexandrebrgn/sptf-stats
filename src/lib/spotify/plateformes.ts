const REGLES: [RegExp, string][] = [
  // Consoles, télés et cast d'abord : leurs textes contiennent parfois « android » ou « windows ».
  [/playstation|\bps[345]\b|xbox|nintendo/, "Consoles"],
  [/^cast\b|chromecast|google ?cast/, "Cast"],
  [/android[ _-]?tv|\btv\b|_tv\b|tizen|webos|roku|fire ?tv|apple ?tv|bravia/, "Télé"],
  [/^web_?player|web player|browser/, "Navigateur"],
  [/^android/, "Android"],
  [/^windows/, "Windows"],
  [/^(ios|iphone|ipad|ipod)/, "iPhone et iPad"],
  [/^(os ?x|mac ?os|osx|mac\b|darwin)/, "Mac"],
  [/^linux/, "Linux"],
  [/^(unknown|not_available)?$/, "Inconnu"],
];

/** Regroupe les textes bruts de Spotify. Un texte non reconnu garde sa propre ligne. */
export function nomPlateforme(brut: string): string {
  const s = brut.trim().toLowerCase();
  for (const [motif, nom] of REGLES) if (motif.test(s)) return nom;
  return brut.trim();
}

export const AIDE_PLATEFORME: Record<string, string> = {
  Android: "Téléphones et tablettes",
  "iPhone et iPad": "Téléphones et tablettes",
  Cast: "Enceintes et télés connectées, parfois utilisées par d’autres personnes",
  Télé: "Téléviseurs, parfois utilisés par d’autres personnes",
  Consoles: "Consoles de jeu",
  Windows: "Ordinateur",
  Mac: "Ordinateur",
  Linux: "Ordinateur",
  Navigateur: "Lecteur ouvert dans une page web",
  Inconnu: "L’appareil n’a pas été indiqué",
};
