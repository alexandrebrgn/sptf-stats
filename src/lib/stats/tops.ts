import type { Historique } from "@/lib/historique/historique";
import { filtrer } from "@/lib/historique/historique";
import { type Fuseau, moisDe } from "@/lib/spotify/dates";
import { normaliser } from "@/lib/spotify/nettoyage";
import { classer, type Genre, type Ligne, type Tri } from "./classement";

export const PAR_PAGE = 100;
/** « tout », une année (2024) ou un mois (2024-02). */
export type Periode = string;
export type DemandeTop = { genre: Genre; periode: Periode; tri: Tri; recherche: string; page: number };
export type LigneTop = Ligne & {
  rang: number;
  /** Rang dans la période précédente ; null si absent, undefined s'il n'y a rien à comparer. */
  rangAvant?: number | null;
};
export type Top = { lignes: LigneTop[]; total: number; page: number; pages: number; max: number };

export const dansPeriode = (h: Historique, positions: Int32Array, fuseau: Fuseau, periode: Periode) =>
  periode === "tout" ? positions : positions.filter((k) => moisDe(fuseau.jour(h.t[k])).startsWith(periode));

export function periodePrecedente(p: Periode): Periode | null {
  if (p === "tout") return null;
  const [a, m] = p.split("-").map(Number);
  if (!m) return String(a - 1);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
}

export function calculerTop(h: Historique, plateformes: readonly string[], fuseau: Fuseau, d: DemandeTop): Top {
  const positions = filtrer(h, plateformes);
  const classement = classer(h, dansPeriode(h, positions, fuseau, d.periode), fuseau, d.genre, d.tri);
  const precedente = periodePrecedente(d.periode);
  const avant = precedente ? classer(h, dansPeriode(h, positions, fuseau, precedente), fuseau, d.genre, d.tri) : [];
  const rangs = new Map(avant.map((l, i) => [l.cle, i + 1]));
  const cherche = normaliser(d.recherche.trim());
  const lignes = classement
    .map((l, i): LigneTop => ({ ...l, rang: i + 1, ...(avant.length && { rangAvant: rangs.get(l.cle) ?? null }) }))
    // Le rang reste celui du classement complet.
    .filter((l) => !cherche || normaliser(`${l.nom}\n${l.artiste}`).includes(cherche));
  const pages = Math.max(1, Math.ceil(lignes.length / PAR_PAGE));
  const page = Math.min(Math.max(1, d.page), pages);
  return {
    lignes: lignes.slice((page - 1) * PAR_PAGE, page * PAR_PAGE),
    total: lignes.length,
    page,
    pages,
    max: classement[0] ? (d.tri === "temps" ? classement[0].ms : classement[0].ecoutes) : 0,
  };
}
