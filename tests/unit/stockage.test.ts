import { describe, expect, it } from "vitest";
import { compresser, decompresser } from "@/lib/historique/format";
import { retirerDoublons } from "@/lib/spotify/doublons";
import type { FichierValide } from "@/lib/spotify/types";
import { remplacer, type Distant } from "@/lib/stockage/remplacer";
import { Conflit, type Octets, type Profil } from "@/lib/stockage/types";
import { chargerExport, exportPresent } from "./export-reel";
import { fichier, jours } from "./fabrique";

const octets = (t: string) => new TextEncoder().encode(t) as Octets;

/** Serveur en mémoire, avec les mêmes refus que le vrai, qui tombe en panne à l'opération choisie. */
function serveur(panneA = Infinity) {
  const fichiers = new Map<string, Octets>([["moi/ancien", octets("ancien")]]);
  const etat = { fichier: "moi/ancien", majLe: "1", panneA };
  let n = 0;
  const passer = () => {
    if (n++ === etat.panneA) throw new Error("Coupure réseau");
  };
  const d: Distant = {
    lister: async () => (passer(), [...fichiers.keys()]),
    envoyer: async (c, o) => (passer(), void fichiers.set(c, o)),
    telecharger: async (c) => (passer(), fichiers.get(c)!),
    supprimer: async (cs) => (passer(), cs.forEach((c) => c !== etat.fichier && fichiers.delete(c))),
    publier: async (c, attendu) => {
      passer();
      if (attendu !== etat.majLe) return null;
      Object.assign(etat, { fichier: c, majLe: String(Number(attendu) + 1) });
      return etat.majLe;
    },
  };
  return { d, etat, fichiers, enVigueur: () => new TextDecoder().decode(fichiers.get(etat.fichier)) };
}
const profil: Profil = { reglages: {}, imports: {}, fichier: "moi/ancien", taille: 6, majLe: "1" };

describe("enregistrement", () => {
  it("remplace puis supprime l'ancien", async () => {
    const s = serveur();
    const p = await remplacer(s.d, octets("nouveau"), profil, {}, "moi/nouveau");
    expect([s.enVigueur(), [...s.fichiers.keys()], p.fichier, p.majLe]).toEqual(["nouveau", ["moi/nouveau"], "moi/nouveau", "2"]);
  });
  it("10. coupure à chaque étape : l'ancien historique est intact, et on peut réessayer", async () => {
    for (const etape of [0, 1, 2, 3]) {
      const s = serveur(etape);
      await expect(remplacer(s.d, octets("nouveau"), profil, {}, "moi/a")).rejects.toThrow("Coupure");
      expect(s.enVigueur()).toBe("ancien");
      s.etat.panneA = Infinity;
      await remplacer(s.d, octets("nouveau"), profil, {}, "moi/b");
      expect([s.enVigueur(), s.fichiers.size]).toEqual(["nouveau", 1]);
    }
  });
  it("coupure après la publication : le nouveau est en vigueur", async () => {
    const s = serveur(4);
    await remplacer(s.d, octets("nouveau"), profil, {}, "moi/a");
    expect(s.enVigueur()).toBe("nouveau");
  });
  it("un envoi abîmé n'est pas mis en vigueur", async () => {
    const s = serveur();
    s.d.telecharger = async () => octets("nouvea?");
    await expect(remplacer(s.d, octets("nouveau"), profil, {}, "moi/a")).rejects.toThrow("abîmé");
    expect(s.enVigueur()).toBe("ancien");
  });
  it("signale un changement fait dans un autre onglet au lieu d'écraser", async () => {
    const s = serveur();
    s.etat.majLe = "7";
    await expect(remplacer(s.d, octets("nouveau"), profil, {}, "moi/a")).rejects.toBeInstanceOf(Conflit);
    expect([s.enVigueur(), s.fichiers.size]).toEqual(["ancien", 1]);
  });
});

describe("format enregistré", () => {
  it("aller-retour sans perte, textes d'origine compris", async () => {
    const e = (fichier("a.json", jours("2023-01-01", 50, "日本語")) as FichierValide).ecoutes;
    expect(await decompresser(await compresser(e))).toEqual(e);
  });
  it("refuse un fichier abîmé ou d'une version inconnue", async () => {
    await expect(decompresser(octets("pas du gzip"))).rejects.toThrow();
    const { depuisFormat } = await import("@/lib/historique/format");
    expect(() => depuisFormat({ v: 2 })).toThrow("Version");
    expect(() => depuisFormat({ v: 1, t: [1], i: [], ms: [], p: [], c: [] })).toThrow("abîmé");
  });
  it.skipIf(!exportPresent)("export réel : 74 953 lignes, moins de 1 Mo", async () => {
    const e = retirerDoublons(chargerExport().flatMap((f) => f.ecoutes)).gardees.filter((x) => x.titre !== null);
    const o = await compresser(e);
    expect(e.length).toBe(74_953);
    expect(o.length).toBeLessThan(1024 ** 2);
    expect(await decompresser(o)).toEqual([...e].sort((a, b) => a.t - b.t));
  });
});
