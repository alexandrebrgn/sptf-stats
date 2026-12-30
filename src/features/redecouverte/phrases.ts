import { enLettres, entreMois, nomMois, pluriel } from "@/lib/format";
import { moisDe } from "@/lib/spotify/dates";
import type { Retrouve } from "@/lib/stats/redecouverte";

/** Pourquoi ce titre est là : « 22 écoutes en trois semaines en juin 2024, puis presque plus rien ». */
export function raison(r: Retrouve, favori: boolean): string {
  if (favori) return `${pluriel(r.ecoutes, "écoute")} en tout, puis plus rien depuis ${nomMois(moisDe(r.derniereToutes))}.`;
  const jours = r.finPic - r.debutPic + 1;
  const semaines = Math.round(jours / 7);
  const temps = semaines >= 2 ? `${enLettres(semaines)} semaines` : `${enLettres(jours)} jours`;
  const quand = entreMois(moisDe(r.debutPic), moisDe(r.finPic));
  const suite = !r.apres ? "plus rien" : r.apres <= r.pic / 4 ? "presque plus rien" : `seulement ${pluriel(r.apres, "écoute")}`;
  return `${pluriel(r.pic, "écoute")} en ${temps} ${quand}, puis ${suite}.`;
}
