import type { Historique } from "@/lib/historique/historique";
import { REGLAGES } from "@/lib/reglages";
import { type Fuseau, moisDe } from "@/lib/spotify/dates";

export type StatPlateforme = { nom: string; ecoutes: number; ms: number; debut: string; fin: string };

/** Plateformes réellement trouvées, de la plus à la moins utilisée. */
export function listerPlateformes(h: Historique, fuseau: Fuseau): StatPlateforme[] {
  const stats = h.plateformes.map((nom) => ({ nom, ecoutes: 0, ms: 0, debut: 0, fin: 0 }));
  for (let k = 0; k < h.t.length; k++) {
    if (h.ms[k] < REGLAGES.ecouteMinMs) continue;
    const s = stats[h.plateforme[k]];
    if (!s.ecoutes++) s.debut = h.t[k];
    s.ms += h.ms[k];
    s.fin = h.t[k];
  }
  return stats
    .filter((s) => s.ecoutes)
    .sort((a, b) => b.ecoutes - a.ecoutes || a.nom.localeCompare(b.nom))
    .map((s) => ({ ...s, debut: moisDe(fuseau.jour(s.debut)), fin: moisDe(fuseau.jour(s.fin)) }));
}
