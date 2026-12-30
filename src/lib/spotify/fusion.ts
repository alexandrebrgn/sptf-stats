import { cleTitre } from "./nettoyage";

/** Réunit les éléments reliés entre eux, de proche en proche. */
export class Groupes {
  private parent: number[];
  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i);
  }
  racine(i: number): number {
    while (this.parent[i] !== i) {
      this.parent[i] = this.parent[this.parent[i]];
      i = this.parent[i];
    }
    return i;
  }
  unir(a: number, b: number) {
    const ra = this.racine(a);
    const rb = this.racine(b);
    if (ra !== rb) this.parent[Math.max(ra, rb)] = Math.min(ra, rb);
  }
}

export type Version = readonly [id: string, titre: string, artiste: string, album: string];

/** Pour chaque version, le numéro de son titre : même identifiant, ou même titre nettoyé et même artiste. */
export function fusionnerVersions(versions: readonly Version[]): Int32Array {
  const groupes = new Groupes(versions.length);
  const vus = new Map<string, number>();
  const relier = (cle: string, i: number) => {
    const autre = vus.get(cle);
    if (autre === undefined) vus.set(cle, i);
    else groupes.unir(autre, i);
  };
  versions.forEach(([id, titre, artiste], i) => {
    if (id) relier(`id\n${id}`, i);
    relier(`nom\n${cleTitre(titre, artiste)}`, i);
  });
  return Int32Array.from(versions, (_, i) => groupes.racine(i));
}
