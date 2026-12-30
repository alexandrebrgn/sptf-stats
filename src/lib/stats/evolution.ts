import type { Historique } from "@/lib/historique/historique";
import { filtrer } from "@/lib/historique/historique";
import { type Fuseau, moisDe, moisEntre } from "@/lib/spotify/dates";
import { cleArtiste } from "@/lib/spotify/nettoyage";
import { classer, type Ligne } from "./classement";

export const ARTISTES_MAX = 5;
export type MoisEvolution = {
  mois: string;
  ecoutes: number;
  ms: number;
  /** Titres écoutés ce mois-là pour la première fois, et titres déjà connus. */
  nouveaux: number;
  connus: number;
  titre: Ligne | null;
  artiste: Ligne | null;
};
export type Evolution = { mois: MoisEvolution[]; artistes: { cle: string; nom: string }[] };

export function calculerEvolution(h: Historique, plateformes: readonly string[], fuseau: Fuseau): Evolution {
  if (!h.t.length) return { mois: [], artistes: [] };
  const positions = filtrer(h, plateformes);
  const parMois = new Map<string, number[]>(moisEntre(fuseau.jour(h.t[0]), fuseau.jour(h.t[h.t.length - 1])).map((m) => [m, []]));
  for (const k of positions) parMois.get(moisDe(fuseau.jour(h.t[k])))!.push(k);
  const dejaVus = new Set<number>();
  return {
    mois: [...parMois].map(([mois, ks]) => {
      const titres = new Set(ks.map((k) => h.titreDe[h.version[k]]));
      let nouveaux = 0;
      for (const t of titres) {
        if (dejaVus.has(t)) continue;
        nouveaux++;
        dejaVus.add(t);
      }
      return {
        mois,
        ecoutes: ks.length,
        ms: ks.reduce((s, k) => s + h.ms[k], 0),
        nouveaux,
        connus: titres.size - nouveaux,
        titre: classer(h, ks, fuseau, "titre")[0] ?? null,
        artiste: classer(h, ks, fuseau, "artiste")[0] ?? null,
      };
    }),
    artistes: classer(h, positions, fuseau, "artiste").slice(0, 300).map(({ cle, nom }) => ({ cle, nom })),
  };
}

export type Serie = { cle: string; nom: string; ecoutes: number[] };

/** Écoutes par mois de quelques artistes, dans l'ordre demandé et sur les mêmes mois que l'évolution. */
export function comparerArtistes(h: Historique, plateformes: readonly string[], fuseau: Fuseau, cles: readonly string[]): Serie[] {
  if (!h.t.length) return [];
  const mois = moisEntre(fuseau.jour(h.t[0]), fuseau.jour(h.t[h.t.length - 1]));
  const rang = new Map(mois.map((m, i) => [m, i]));
  const cleDe = h.versions.map(([, , artiste]) => cleArtiste(artiste));
  const positions = filtrer(h, plateformes);
  return cles.slice(0, ARTISTES_MAX).flatMap((cle) => {
    const ks = positions.filter((k) => cleDe[h.version[k]] === cle);
    if (!ks.length) return [];
    const ecoutes = new Array<number>(mois.length).fill(0);
    for (const k of ks) ecoutes[rang.get(moisDe(fuseau.jour(h.t[k])))!]++;
    return [{ cle, nom: classer(h, ks, fuseau, "artiste")[0].nom, ecoutes }];
  });
}
