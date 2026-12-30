import type { Ecoute } from "./types";

/**
 * Même titre, même fin d'écoute à la seconde ET même durée à la milliseconde.
 * Les trois à la fois : réécouter un titre en boucle ne crée jamais de doublon.
 */
export const cleEcoute = (e: Ecoute) => `${e.t}|${e.ms}|${e.id}`;

export function retirerDoublons(ecoutes: Iterable<Ecoute>): { gardees: Ecoute[]; doublons: number } {
  const vues = new Set<string>();
  const gardees: Ecoute[] = [];
  let doublons = 0;
  for (const e of ecoutes) {
    const cle = cleEcoute(e);
    if (vues.has(cle)) doublons++;
    else {
      vues.add(cle);
      gardees.push(e);
    }
  }
  return { gardees, doublons };
}
