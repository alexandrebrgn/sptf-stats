import { versDate } from "@/lib/spotify/dates";

const nombre = new Intl.NumberFormat("fr-FR");
export const n = (x: number) => nombre.format(x);
export const pluriel = (x: number, mot: string, plusieurs = `${mot}s`) => `${n(x)} ${x > 1 ? plusieurs : mot}`;
export const heures = (ms: number) => Math.round(ms / 3_600_000);

const MOIS = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" ");
export const nomMois = (m: string) => `${MOIS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
const COURTS = "janv. févr. mars avr. mai juin juil. août sept. oct. nov. déc.".split(" ");
export const moisCourt = (m: string) => `${COURTS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
export const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const longue = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
export const date = (jour: number) => longue.format(versDate(jour)).replace(/^1 /, "1er ");

const LETTRES = "zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize".split(" ");
export const enLettres = (x: number) => LETTRES[x] ?? n(x);

/** Durée approchée entre deux jours : « 5 ans », « 8 mois », « 12 jours ». */
export function duree(debut: number, fin: number): { nombre: number; unite: string } {
  const jours = fin - debut + 1;
  const ans = Math.round(jours / 365.25);
  if (jours >= 548) return { nombre: ans, unite: "ans" };
  const mois = Math.round(jours / 30.44);
  if (mois >= 2) return { nombre: mois, unite: "mois" };
  return { nombre: jours, unite: jours > 1 ? "jours" : "jour" };
}

/** Temps d'écoute : « 45 min » ou « 1 807 h ». */
export const dureeEcoute = (ms: number) => (ms < 3_600_000 ? `${Math.round(ms / 60_000)} min` : `${n(heures(ms))} h`);

/** Identifiant d'un titre du catalogue, par opposition à un fichier local. */
export const estTitreSpotify = (id: string) => /^[0-9A-Za-z]{22}$/.test(id);
export const lienSpotify = (id: string) => `https://open.spotify.com/track/${id}`;

/** « en juin 2024 », « entre mai et juin 2023 ». */
export function entreMois(debut: string, fin: string) {
  if (debut === fin) return `en ${nomMois(debut)}`;
  const memeAnnee = debut.slice(0, 4) === fin.slice(0, 4);
  return `entre ${memeAnnee ? nomMois(debut).slice(0, -5) : nomMois(debut)} et ${nomMois(fin)}`;
}
