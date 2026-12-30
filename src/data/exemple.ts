import { cleArtiste } from "@/lib/spotify/nettoyage";

type LigneSpotify = {
  ts: string;
  platform: string;
  ms_played: number;
  conn_country: string;
  master_metadata_track_name: string;
  master_metadata_album_artist_name: string;
  master_metadata_album_album_name: string;
  spotify_track_uri: string;
};

/** Historique inventé, pour découvrir le site sans fichiers. Artistes et titres n'existent pas. */
export const FICHIER_EXEMPLE = "exemple.json";

const ARTISTES: [nom: string, style: string][] = [
  ["Les Marées Basses", "Pop française"], ["Orage Tranquille", "Rock indé"], ["Nina Valombre", "Chanson française"],
  ["Cobalt Avenue", "New wave & synth-pop"], ["Moka Station", "Hip-hop US"], ["Le Phare d’Izel", "Folk & country"],
  ["Tessa Brume", "Bedroom pop"], ["Atelier Lunaire", "Ambient & slowed"], ["Kiosque 27", "Rap français"],
  ["Velours Minuit", "R&B"], ["Papier Buvard", "Pop"], ["The Quiet Harbours", "Dream pop"],
  ["Sable & Néon", "Électro & dance"], ["Fanfare Oblique", "Disco & funk"], ["Ourse Mineure", "Rock progressif"],
  ["Camille Doriane", "Soul"], ["青い灯台", "J-pop"], ["Quai Numéro Six", "Rock alternatif"],
];
const DEBUTS = ["Lumière", "Rivage", "Vertige", "Carrousel", "Demain", "Nuit", "Jardin", "Signal", "Dimanche", "Horizon", "Miroir", "Tempête"];
const FINS = ["d’hiver", "sous la pluie", "au ralenti", "sans toi", "électrique", "de juillet", "perdu", "à trois heures"];

export const GENRES_EXEMPLE = Object.fromEntries(ARTISTES.map(([nom, style]) => [cleArtiste(nom), style]));

/** Hasard reproductible : l'exemple est le même pour tout le monde. */
function hasard(graine: number) {
  let a = graine;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const JOUR = 86_400_000;
const DUREE = 1_150;

export function creerExemple(maintenant: number): LigneSpotify[] {
  const alea = hasard(27);
  const entier = (max: number) => Math.floor(alea() * max);
  const titres = ARTISTES.flatMap(([artiste], a) =>
    Array.from({ length: 14 }, (_, i) => ({
      artiste,
      titre: `${DEBUTS[(i + a * 5) % DEBUTS.length]} ${FINS[(i * 3 + a) % FINS.length]}`,
      album: i < 8 ? `${DEBUTS[(a * 7) % DEBUTS.length]}s` : `${DEBUTS[(a * 3 + 1) % DEBUTS.length]} II`,
      // Identifiant volontairement invalide : aucun lien vers un vrai titre.
      uri: `spotify:track:exemple-${a}-${i}`,
      ms: 150_000 + ((a * 37 + i * 53) % 120) * 1000,
    })),
  );
  // Titres écoutés en boucle quelques semaines, puis abandonnés : de quoi remplir Redécouverte.
  const boucles = Array.from({ length: 14 }, (_, i) => ({ titre: titres[(i * 17 + 11) % titres.length], debut: 60 + i * 52, duree: 14 + (i % 3) * 5 }));
  const reserves = new Set(boucles.map((b) => b.titre));
  const courants = titres.filter((t) => !reserves.has(t));
  const lignes: LigneSpotify[] = [];
  const debut = Math.floor(maintenant / JOUR) * JOUR - DUREE * JOUR;

  for (let j = 0; j < DUREE; j++) {
    const saison = 1 + 0.5 * Math.sin((j / 365) * 2 * Math.PI);
    const nombre = alea() < 0.08 ? 0 : Math.round((6 + entier(18)) * saison);
    const enBoucle = boucles.filter((b) => j >= b.debut && j < b.debut + b.duree);
    // Le goût du moment se déplace d'un artiste à l'autre.
    const centre = (j / DUREE) * courants.length;
    let t = debut + j * JOUR + (7 + entier(3)) * 3_600_000;
    for (let k = 0; k < nombre; k++) {
      const boucle = enBoucle.length && alea() < 0.14 ? enBoucle[entier(enBoucle.length)].titre : null;
      const loin = Math.floor(centre + (alea() + alea() - 1) * 70 + courants.length) % courants.length;
      const x = boucle ?? courants[alea() < 0.25 ? entier(30) : loin];
      const zappe = alea() < 0.15;
      t += (zappe ? 12_000 : x.ms) + (alea() < 0.2 ? entier(70) * 60_000 : 1000);
      lignes.push({
        ts: new Date(t).toISOString().replace(/\.\d+Z$/, "Z"),
        platform: j % 9 === 4 ? "google cast" : k % 4 === 3 ? "windows" : "android",
        ms_played: zappe ? 12_000 : x.ms,
        conn_country: j > 600 && j < 612 ? "PT" : "FR",
        master_metadata_track_name: x.titre,
        master_metadata_album_artist_name: x.artiste,
        master_metadata_album_album_name: x.album,
        spotify_track_uri: x.uri,
      });
    }
  }
  return lignes.filter((l) => Date.parse(l.ts) < maintenant);
}
