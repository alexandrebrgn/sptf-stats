/** Nom sans dossier, extension ni ajout du système : « (1) », « - Copie », « copy ». « _1 » est gardé. */
export function nomDeBase(nom: string): string {
  let s = nom.split(/[\\/]/).pop()!.replace(/\.json$/i, "").trim();
  for (;;) {
    const suite = s.replace(/\s*(?:\(\d+\)|[-–—]\s*copie|\bcopie|[-–—]\s*copy|\bcopy(?:\s+\d+)?)$/i, "").trim();
    if (!suite || suite === s) return s;
    s = suite;
  }
}

/**
 * Indices tirés des noms : numéro sauté, ou suite sans début.
 * Deux formes existent : un numéro par année (2024, 2024_1), ou un numéro
 * continu sur toute la période (2022-2023_4, 2023_5).
 */
export function indicesDeNom(noms: readonly string[]): string[] {
  const lus = noms.flatMap((nom) => {
    const m = /^(.*?)(\d{4})(?:-(\d{4}))?(?:_(\d+))?$/.exec(nomDeBase(nom));
    return m ? [{ prefixe: m[1], annee: m[2], fin: m[3], numero: m[4] === undefined ? null : Number(m[4]) }] : [];
  });
  const continu = lus.some((l) => l.fin || l.numero === 0);
  const series = new Map<string, Set<number>>();
  for (const l of lus) {
    if (continu && l.numero === null) continue;
    const cle = continu ? l.prefixe : l.prefixe + l.annee;
    series.set(cle, (series.get(cle) ?? new Set()).add(l.numero ?? 0));
  }
  const manquants: string[] = [];
  for (const [cle, numeros] of [...series].sort(([a], [b]) => a.localeCompare(b))) {
    const max = Math.max(...numeros);
    // En numérotation continue, le premier numéro peut être 0 ou 1.
    for (let n = continu && !numeros.has(0) ? 1 : 0; n < max; n++) {
      if (!numeros.has(n)) manquants.push(continu ? `n° ${n}` : n ? `${cle}_${n}` : cle);
    }
  }
  return manquants;
}
