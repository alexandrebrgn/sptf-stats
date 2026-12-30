import { describe, expect, it } from "vitest";
import { construireHistorique } from "@/lib/historique/historique";
import { creerFuseau, versDate } from "@/lib/spotify/dates";
import { fusionnerVersions } from "@/lib/spotify/fusion";
import { cleTitre, nettoyerAlbum, nettoyerTitre } from "@/lib/spotify/nettoyage";
import { nomPlateforme } from "@/lib/spotify/plateformes";
import type { FichierValide } from "@/lib/spotify/types";
import { calculerAccueil } from "@/lib/stats/accueil";
import { fichier, jours, ligne } from "./fabrique";

const groupes = (...v: [string, string, string][]) => [...fusionnerVersions(v.map(([id, t, a]) => [id, t, a, ""] as const))];

describe("nettoyage et fusion", () => {
  it.each([
    ["Money - 2011 Remastered Version", "Money"],
    ["Money (Remastered 2011)", "Money"],
    ["Titre - Radio Edit", "Titre"],
    ["Titre - Single Version / Mono", "Titre"],
    ["Titre - Edit", "Titre"],
    ["Titre - Live", "Titre - Live"],
    ["Titre (Acoustic)", "Titre (Acoustic)"],
    ["Titre - Remix", "Titre - Remix"],
    ["Titre - 2022 mix", "Titre - 2022 mix"],
    ["Titre - Slowed", "Titre - Slowed"],
    ["Stereo", "Stereo"],
  ])("%s", (brut, net) => expect(nettoyerTitre(brut)).toBe(net));

  it("ne confond jamais des titres japonais ou chinois d'un même artiste", () => {
    const g = groupes(["a", "やさしさに包まれたなら", "荒井由実"], ["b", "ひこうき雲", "荒井由実"], ["c", "卒業写真", "荒井由実"]);
    expect(new Set(g).size).toBe(3);
  });
  it("réunit par identifiant, par titre nettoyé, et de proche en proche", () => {
    expect(new Set(groupes(["a", "X", "Z"], ["a", "Y", "Z"], ["b", "y - Remastered 2009", "z"])).size).toBe(1);
    expect(new Set(groupes(["a", "X", "Z"], ["b", "X", "Autre"])).size).toBe(2);
  });
  it("applique les alias", () => {
    expect(cleTitre("Let's just be friends", "杨振宇")).toBe(cleTitre("我們還是做朋友吧", "楊振宇"));
  });
  it("albums", () => {
    expect(nettoyerAlbum("The Wall (Remastered)")).toBe("The Wall");
    expect(nettoyerAlbum("Album (Deluxe)")).toBe("Album (Deluxe)");
  });
});

it.each([
  ["android", "Android"],
  ["Android-tablet OS 11 API 30 (x)", "Android"],
  ["Windows 10 (10.0.22000; x64; AppX)", "Windows"],
  ["iOS 17.1 (iPhone15,2)", "iPhone et iPad"],
  ["OS X 13.4.0 [arm 2]", "Mac"],
  ["Linux [x86-64 0]", "Linux"],
  ["web_player windows 10;chrome 120;desktop", "Navigateur"],
  ["cast", "Cast"],
  ["Partner android_tv Sony;BRAVIA", "Télé"],
  ["PlayStation 5", "Consoles"],
  ["", "Inconnu"],
  ["unknown", "Inconnu"],
  ["Grille-pain 3000", "Grille-pain 3000"],
])("plateforme « %s »", (brut, nom) => expect(nomPlateforme(brut)).toBe(nom));

describe("fuseau", () => {
  const lire = (f: string, iso: string) => {
    const z = creerFuseau(f);
    const t = Date.parse(iso) / 1000;
    return [versDate(z.jour(t)).toISOString().slice(0, 10), z.heure(t)];
  };
  it("suit les changements d'heure", () => {
    expect(lire("Europe/Paris", "2024-03-31T00:59:59Z")).toEqual(["2024-03-31", 1]);
    expect(lire("Europe/Paris", "2024-03-31T01:00:00Z")).toEqual(["2024-03-31", 3]);
    expect(lire("Europe/Paris", "2023-12-31T23:30:00Z")).toEqual(["2024-01-01", 0]);
    expect(lire("Asia/Kolkata", "2024-01-01T18:31:00Z")).toEqual(["2024-01-02", 0]);
    expect(lire("America/New_York", "2024-01-01T03:00:00Z")).toEqual(["2023-12-31", 22]);
  });
});

describe("accueil", () => {
  const historique = (l: Parameters<typeof fichier>[1]) => construireHistorique((fichier("a.json", l) as FichierValide).ecoutes);
  const UTC = creerFuseau("UTC");
  it("départage par écoutes, puis jours, puis date la plus récente", () => {
    const h = historique([
      ligne("2023-01-01T10:00:00Z", "Un jour"), ligne("2023-01-01T11:00:00Z", "Un jour"),
      ligne("2023-01-01T12:00:00Z", "Ancien"), ligne("2023-01-02T12:00:00Z", "Ancien"),
      ligne("2023-01-01T13:00:00Z", "Récent"), ligne("2023-01-03T12:00:00Z", "Récent"),
    ]);
    expect(calculerAccueil(h, h.plateformes, UTC)!.topTitres.map((t) => t.nom)).toEqual(["Récent", "Ancien", "Un jour"]);
  });
  it("garde toute la frise quand un filtre vide une période", () => {
    const h = historique([...jours("2022-12-01", 10), ...jours("2023-02-01", 10).map((l) => ({ ...l, platform: "cast" }))]);
    const s = calculerAccueil(h, ["Android"], UTC)!;
    expect(s.mois.map((m) => m.ecoutes)).toEqual([10, 0, 0]);
    expect(s.annees[1]).toMatchObject({ annee: 2023, ecoutes: 0, titre: null });
    expect(calculerAccueil(h, [], UTC)!.ecoutes).toBe(0);
  });
});
