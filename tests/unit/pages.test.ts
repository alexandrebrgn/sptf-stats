import { beforeAll, describe, expect, it } from "vitest";
import { construireHistorique, type Historique } from "@/lib/historique/historique";
import { creerFuseau, jourDe } from "@/lib/spotify/dates";
import { retirerDoublons } from "@/lib/spotify/doublons";
import type { Ecoute } from "@/lib/spotify/types";
import { calculerEvolution, comparerArtistes } from "@/lib/stats/evolution";
import { calculerFiche, referenceDe } from "@/lib/stats/fiche";
import { calculerGenres, detaillerGenre } from "@/lib/stats/genres";
import { A_CLASSER } from "@/lib/stats/styles";
import { calculerMoments } from "@/lib/stats/moments";
import { redecouvrir, scoreBrut, seuilsAdaptes } from "@/lib/stats/redecouverte";
import { calculerTop, periodePrecedente } from "@/lib/stats/tops";
import { chargerExport, exportPresent } from "./export-reel";

const UTC = creerFuseau("UTC");
const PARIS = creerFuseau("Europe/Paris");
const JOUR = 86_400;
const T0 = Date.UTC(2023, 0, 2) / 1000;
/** Une écoute du titre `titre`, `j` jours après le lundi 2 janvier 2023. */
const e = (titre: string, j: number, plus: Partial<Ecoute> = {}): Ecoute => ({
  t: T0 + j * JOUR + 3600 * 12, ms: 200_000, id: `id-${titre}`, titre, artiste: "Artiste", album: "Album", plateforme: "android", pays: "FR", ...plus,
});
const suite = (n: number, f: (i: number) => Ecoute) => Array.from({ length: n }, (_, i) => f(i));
const tout = (h: Historique) => h.plateformes;

describe("classements", () => {
  const h = construireHistorique([
    ...suite(3, (i) => e("A", i)), ...suite(2, (i) => e("B", i, { t: T0 + i * JOUR })),
    ...suite(1, (i) => e("A", 31 + i)), ...suite(4, (i) => e("B", 31 + i, { t: T0 + (31 + i) * JOUR })), e("C", 32),
  ]);
  const top = (d: object) => calculerTop(h, tout(h), UTC, { genre: "titre", periode: "tout", tri: "ecoutes", recherche: "", page: 1, ...d });
  it("compare le rang à la période précédente", () => {
    expect(top({ periode: "2023-02" }).lignes.map((l) => [l.nom, l.rang, l.rangAvant])).toEqual([["B", 1, 2], ["C", 2, null], ["A", 3, 1]]);
    expect(top({}).lignes[0].rangAvant).toBeUndefined();
  });
  it("garde le rang réel pendant une recherche, et borne la page", () => {
    expect(top({ recherche: "a", periode: "2023-01", page: 99 })).toMatchObject({ page: 1, pages: 1 });
    expect(top({ recherche: "c" }).lignes).toMatchObject([{ nom: "A" }, { nom: "B" }, { nom: "C", rang: 3 }].filter((l) => top({ recherche: "c" }).lignes.some((x) => x.nom === l.nom)));
  });
  it("période précédente", () => {
    expect(["tout", "2024", "2024-01", "2024-11"].map(periodePrecedente)).toEqual([null, "2023", "2023-12", "2024-10"]);
  });
});

describe("fiche", () => {
  it("retrouve un titre par l'identifiant de n'importe laquelle de ses versions", () => {
    const h = construireHistorique([...suite(3, (i) => e("Chanson", i)), e("Chanson - Remastered 2011", 40, { id: "autre", album: "Compilation" }), e("X", 1)]);
    const f = calculerFiche(h, tout(h), UTC, "titre", "autre")!;
    expect(f).toMatchObject({ rang: 1, ligne: { nom: "Chanson", ecoutes: 4 }, premiere: jourDe(2023, 0, 2), derniere: jourDe(2023, 1, 11) });
    expect(referenceDe("titre", f.ligne)).toBe("id-Chanson");
    expect([f.titres.map((t) => t.nom), f.albums.map((a) => a.nom), f.mois.map((m) => m.ecoutes)]).toEqual([["X"], ["Album", "Compilation"], [3, 1]]);
    expect(calculerFiche(h, tout(h), UTC, "titre", "inconnu")).toBeNull();
  });
});

describe("redécouverte", () => {
  /** 8 écoutes en 8 jours, puis des centaines d'autres titres pendant un an. */
  const base = [...suite(8, (i) => e("Perdu", i)), ...suite(400, (i) => e(`Autre ${i % 100}`, 20 + i, { artiste: "Z" }))];
  const noms = (x: Ecoute[], plateformes = ["Android"]) => redecouvrir(construireHistorique(x), plateformes, UTC).disparus.map((r) => r.nom);
  it("retient un titre écouté en boucle puis abandonné", () => expect(noms(base)).toEqual(["Perdu"]));
  it("un titre encore joué sur une plateforme décochée n'a pas disparu", () =>
    expect(noms([...base, e("Perdu", 390, { plateforme: "google cast" })])).toEqual([]));
  it("sans écoutes récentes sur les plateformes choisies, rien n'est « abandonné »", () =>
    expect(noms([...base.slice(0, 30), ...suite(400, (i) => e(`Cast ${i}`, 60 + i, { plateforme: "google cast" }))])).toEqual([]));
  it("signale un titre souvent zappé et baisse son score", () => {
    const r = redecouvrir(construireHistorique([...base, ...suite(5, (i) => e("Perdu", 9 + i, { ms: 4_000 }))]), ["Android"], UTC).disparus[0];
    expect(r).toMatchObject({ zappes: 5, zappe: true });
    expect(r.score).toBeCloseTo(scoreBrut(r) * 0.8);
  });
  it("seuils bornés, historique vide accepté", () => {
    expect(seuilsAdaptes([1, 2], 10)).toEqual({ totalMax: 15, silenceActifMin: 150 });
    expect(seuilsAdaptes(new Array(100).fill(90), 1e6)).toEqual({ totalMax: 40, silenceActifMin: 1500 });
    expect(redecouvrir(construireHistorique([]), [], UTC).disparus).toEqual([]);
  });
});

describe("évolution, genres et moments", () => {
  const h = construireHistorique([e("A", 0, { artiste: "ABBA" }), e("A", 40, { artiste: "ABBA" }), e("B", 41, { artiste: "Inconnu au bataillon" }), e("B", 42, { artiste: "Inconnu au bataillon", pays: "BE" }), e("C", 43, { artiste: "ABBA" })]);
  it("distingue titres nouveaux et déjà connus", () => {
    expect(calculerEvolution(h, tout(h), UTC).mois.map((m) => [m.ecoutes, m.nouveaux, m.connus])).toEqual([[1, 1, 0], [4, 2, 1]]);
    expect(comparerArtistes(h, tout(h), UTC, ["abba", "absent"])).toEqual([{ cle: "abba", nom: "ABBA", ecoutes: [1, 2] }]);
  });
  it("classe par style, corrections comprises", () => {
    const g = calculerGenres(h, tout(h), {});
    expect(g.styles).toEqual([{ nom: "Disco & funk", ecoutes: 3 }, { nom: A_CLASSER, ecoutes: 2 }]);
    expect(g.couverture).toBeCloseTo(0.6);
    expect(calculerGenres(h, tout(h), { "inconnu au bataillon": "Soul" }).couverture).toBe(1);
    expect(detaillerGenre(h, tout(h), UTC, {}, "Disco & funk", 1)).toMatchObject({ ecoutes: 3, part: 0.6, moisRecord: { mois: "2023-02", ecoutes: 2 }, total: 2 });
    expect(detaillerGenre(h, tout(h), UTC, {}, "Soul", 1)).toBeNull();
  });
  it("place les écoutes dans la semaine et trouve la plus longue série", () => {
    const m = calculerMoments(h, tout(h), UTC)!;
    expect([m.grille[0][12], m.grille[5][12]]).toEqual([2, 1]);
    expect(m.serie).toMatchObject({ jours: 4, debut: jourDe(2023, 1, 11) });
    expect(m.pays).toEqual([{ code: "FR", ecoutes: 4 }, { code: "BE", ecoutes: 1 }]);
  });
});

describe.skipIf(!exportPresent)("valeurs de référence des pages", () => {
  const MOI = ["Android", "Windows"];
  let h: Historique;
  beforeAll(() => {
    h = construireHistorique(retirerDoublons(chargerExport().flatMap((f) => f.ecoutes)).gardees);
  });
  it("Redécouverte : 31, 55 et 34 titres, dans l'ordre attendu", () => {
    const r = redecouvrir(h, MOI, PARIS);
    expect([r.disparus.length, r.favoris.length, r.totalMax, r.disparus.filter((x) => x.zappe).length]).toEqual([31, 34, 40, 6]);
    expect(redecouvrir(h, MOI, PARIS, "large").disparus.length).toBe(55);
    const brut = [...r.disparus].sort((a, b) => scoreBrut(b) - scoreBrut(a) || b.pic - a.pic || b.ecoutes - a.ecoutes || a.derniere - b.derniere);
    expect(brut.slice(0, 5).map((x) => [x.nom.split(" (")[0], x.ecoutes, x.pic])).toEqual([
      ["'BIMMER'", 26, 22], ["Tandem", 28, 22], ["Fukashigi no Carte", 14, 13], ["Constipation Blues", 9, 9], ["Wayeh", 9, 9],
    ]);
    expect(r.favoris[0]).toMatchObject({ ecoutes: 114 });
    expect(r.favoris[0].nom).toMatch(/^All The Time/);
  });
  it("genres : 85 % des écoutes", () => expect(Math.round(calculerGenres(h, MOI, {}).couverture * 100)).toBe(85));
  it("titre en boucle : 26 écoutes de Lovely Day le 15 novembre 2022", () =>
    expect(calculerMoments(h, MOI, PARIS)!.boucle).toMatchObject({ ecoutes: 26, jour: jourDe(2022, 10, 15), titre: { nom: "Lovely Day" } }));
  it("premier mois record et tops", () => {
    const t = calculerTop(h, MOI, PARIS, { genre: "artiste", periode: "tout", tri: "ecoutes", recherche: "", page: 1 });
    expect(t.lignes.slice(0, 3).map((l) => [l.nom, l.ecoutes])).toEqual([["BENEE", 3056], ["Pink Floyd", 1052], ["Joji", 992]]);
    expect(t.lignes.length).toBe(100);
  });
});
