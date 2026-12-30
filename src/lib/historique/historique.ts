import type { Version } from "@/lib/spotify/fusion";
import { fusionnerVersions } from "@/lib/spotify/fusion";
import { nomPlateforme } from "@/lib/spotify/plateformes";
import type { Ecoute } from "@/lib/spotify/types";
import { REGLAGES } from "@/lib/reglages";

/**
 * Historique complet en colonnes, trié par date, sans doublon ni podcast.
 * Les passages de moins de 30 s sont gardés : la page Redécouverte s'en servira.
 */
export type Historique = {
  t: Float64Array;
  ms: Float64Array;
  /** Position dans `versions`. */
  version: Int32Array;
  /** Position dans `plateformes`. */
  plateforme: Int16Array;
  pays: Int16Array;
  versions: Version[];
  plateformes: string[];
  listePays: string[];
  /** Numéro de titre de chaque version, après fusion. */
  titreDe: Int32Array;
};

function indexeur() {
  const positions = new Map<string, number>();
  return {
    position(s: string) {
      let i = positions.get(s);
      if (i === undefined) positions.set(s, (i = positions.size));
      return i;
    },
    liste: () => [...positions.keys()],
  };
}

export function construireHistorique(ecoutes: readonly Ecoute[]): Historique {
  const triees = ecoutes.filter((e) => e.titre !== null).sort((a, b) => a.t - b.t || a.ms - b.ms || (a.id < b.id ? -1 : 1));
  const n = triees.length;
  const versions: Version[] = [];
  const positions = new Map<string, number>();
  const plateformes = indexeur();
  const pays = indexeur();
  const h = {
    t: new Float64Array(n),
    ms: new Float64Array(n),
    version: new Int32Array(n),
    plateforme: new Int16Array(n),
    pays: new Int16Array(n),
  };
  triees.forEach((e, k) => {
    const titre = e.titre ?? "";
    const cle = `${e.id}\n${titre}\n${e.artiste}\n${e.album}`;
    let v = positions.get(cle);
    if (v === undefined) {
      positions.set(cle, (v = versions.length));
      versions.push([e.id, titre, e.artiste, e.album]);
    }
    h.t[k] = e.t;
    h.ms[k] = e.ms;
    h.version[k] = v;
    h.plateforme[k] = plateformes.position(nomPlateforme(e.plateforme));
    h.pays[k] = pays.position(e.pays);
  });
  return {
    ...h,
    versions,
    plateformes: plateformes.liste(),
    listePays: pays.liste(),
    titreDe: fusionnerVersions(versions),
  };
}

/** Positions des écoutes valables sur les plateformes choisies. Rien n'est retiré de l'historique. */
export function filtrer(h: Historique, plateformes: readonly string[]): Int32Array {
  const choisies = h.plateformes.map((p) => plateformes.includes(p));
  const garde: number[] = [];
  for (let k = 0; k < h.t.length; k++) {
    if (h.ms[k] >= REGLAGES.ecouteMinMs && choisies[h.plateforme[k]]) garde.push(k);
  }
  return Int32Array.from(garde);
}
