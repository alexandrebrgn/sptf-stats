import { beforeAll, describe, expect, it } from "vitest";
import { construireHistorique, filtrer, type Historique } from "@/lib/historique/historique";
import { creerFuseau, moisDe } from "@/lib/spotify/dates";
import { retirerDoublons } from "@/lib/spotify/doublons";
import type { Ecoute } from "@/lib/spotify/types";
import { calculerAccueil } from "@/lib/stats/accueil";
import { classer } from "@/lib/stats/classement";
import { listerPlateformes } from "@/lib/stats/plateformes";
import { chargerExport, exportPresent } from "./export-reel";

const PARIS = creerFuseau("Europe/Paris");
const MOI = ["Android", "Windows"];
const heures = (ms: number) => Math.round(ms / 360_000) / 10;

describe.skipIf(!exportPresent)("valeurs de référence de l'export réel", () => {
  let brutes: Ecoute[];
  let h: Historique;
  beforeAll(() => {
    brutes = chargerExport().flatMap((f) => f.ecoutes);
    h = construireHistorique(retirerDoublons(brutes).gardees);
  });

  it("lignes brutes et doublons", () => {
    expect(brutes.length).toBe(75_624);
    expect(retirerDoublons(brutes).gardees.length).toBe(74_987);
  });

  it.each([
    ["Android et Windows", MOI, 36_965, 1806.9, 5_445, 1_209, [97, 5_789, 12_800, 12_519, 5_379, 381]],
    ["tous les appareils", null, 49_294, 2534.4, 7_651, 1_360, [97, 5_810, 14_188, 13_022, 6_520, 9_657]],
  ] as const)("chiffres clés : %s", (_, choix, ecoutes, h1, titres, jours, annees) => {
    const s = calculerAccueil(h, choix ?? h.plateformes, PARIS)!;
    expect({
      ecoutes: s.ecoutes,
      heures: heures(s.ms),
      titres: s.titres,
      jours: s.jours,
      annees: s.annees.map((a) => a.ecoutes),
    }).toEqual({ ecoutes, heures: h1, titres, jours, annees });
  });

  it("classements et records sur Android et Windows", () => {
    const s = calculerAccueil(h, MOI, PARIS)!;
    const court = (l: { nom: string; ecoutes: number }) => [l.nom, l.ecoutes];
    expect(s.topArtistes.slice(0, 3).map(court)).toEqual([["BENEE", 3056], ["Pink Floyd", 1052], ["Joji", 992]]);
    expect(s.topTitres.slice(0, 3).map(court)).toEqual([
      ["One of These Nights", 219],
      ["Wounds Will H.eal", 170],
      ["Comfortably Numb", 160],
    ]);
    expect([s.mois[s.moisRecord].mois, s.mois[s.moisRecord].ecoutes]).toEqual(["2024-02", 1932]);
    expect(s.heureRecord).toBe(17);
    expect(s.mois.at(-1)!.incomplet).toBe(true);
  });

  it("un titre japonais n'est pas additionné avec les autres", () => {
    const mai = filtrer(h, MOI).filter((k) => moisDe(PARIS.jour(h.t[k])) === "2026-05");
    expect(classer(h, mai, PARIS, "titre").find((l) => l.nom === "やさしさに包まれたなら")?.ecoutes).toBe(3);
  });

  it("26 écoutes de « Lovely Day » le 15 novembre 2022", () => {
    const jour = Date.UTC(2022, 10, 15) / 86_400_000;
    const ks = filtrer(h, h.plateformes).filter((k) => PARIS.jour(h.t[k]) === jour);
    const l = classer(h, ks, PARIS, "titre").find((x) => x.artiste === "Bill Withers" && x.nom.startsWith("Lovely Day"));
    expect(l?.ecoutes).toBe(26);
  });

  it("plateformes", () => {
    const l = listerPlateformes(h, PARIS).map((p) => [p.nom, p.ecoutes, p.debut, p.fin]);
    expect(l).toEqual([
      ["Android", 31_166, "2021-12", "2026-10"],
      ["Cast", 12_288, "2023-01", "2026-12"],
      ["Windows", 5_799, "2022-02", "2026-11"],
      ["Linux", 21, "2022-03", "2022-08"],
      ["Inconnu", 20, "2023-07", "2023-07"],
    ]);
  });

  it("décocher puis recocher redonne les mêmes résultats", () => {
    const avant = calculerAccueil(h, h.plateformes, PARIS);
    calculerAccueil(h, MOI, PARIS);
    expect(calculerAccueil(h, h.plateformes, PARIS)).toEqual(avant);
  });
});
