import { strToU8, zipSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import { ouvrirArchive } from "@/lib/spotify/archive";
import { controler, partSimultanee, reunir, type Reponses } from "@/lib/spotify/controle";
import { creerFuseau } from "@/lib/spotify/dates";
import { cleEcoute } from "@/lib/spotify/doublons";
import { indicesDeNom, nomDeBase } from "@/lib/spotify/noms";
import type { FichierLu, FichierValide } from "@/lib/spotify/types";
import { chargerExport, exportPresent } from "./export-reel";
import { fichier, jours, ligne } from "./fabrique";

const PARIS = creerFuseau("Europe/Paris");
const controle = (f: FichierLu[], r: Reponses = {}) => controler(f, r, PARIS)!;
const resultat = (f: FichierLu[], r: Reponses = {}) => {
  const { ecoutes, bilan } = reunir(f, controle(f, r).gardes);
  expect(bilan.juste).toBe(true);
  return { cles: ecoutes.map(cleEcoute).sort(), retenues: bilan.retenues };
};
const types = (f: FichierLu[], r: Reponses = {}) => controle(f, r).questions.map((q) => q.type);

const A = jours("2023-01-01", 120);
const B = jours("2023-05-01", 120);

describe("lecture d'un fichier", () => {
  const etat = (nom: string, x: Parameters<typeof fichier>[1]) => {
    const f = fichier(nom, x);
    return f.etat === "valide" ? "valide" : f.raison;
  };
  it("reconnaît chaque cas par son contenu", () => {
    expect(etat("musique.json", A)).toBe("valide");
    expect(etat("a.json", JSON.stringify(A).slice(0, -40))).toBe("illisible");
    expect(etat("a.json", "")).toBe("vide");
    expect(etat("a.json", "[]")).toBe("vide");
    expect(etat("Playlist1.json", '{"playlists":[]}')).toBe("autre");
    expect(etat("StreamingHistory_music_0.json", [{ endTime: "2023-01-01 10:00", msPlayed: 1 }])).toBe("court");
    expect(etat("Streaming_History_Video_2023.json", A)).toBe("video");
  });
  it("écarte et compte les lignes invalides et les dates impossibles", () => {
    const f = fichier("a.json", [...A, { ts: "hier", ms_played: 5 }, 42 as never, ligne("1999-01-01T00:00:00Z"), ligne("2060-01-01T00:00:00Z")]);
    expect(f).toMatchObject({ etat: "valide", lues: 124, invalides: 4, datesImpossibles: 2 });
    expect(reunir([f], [f.cle]).bilan).toMatchObject({ juste: true, retenues: 120 });
  });
  it("ne garde jamais l'adresse IP", () => {
    expect(JSON.stringify((fichier("a.json", A) as FichierValide).ecoutes)).not.toContain("203.0.113.7");
  });
  it("compte podcasts et passages courts à part", () => {
    const f = fichier("a.json", [...A, ligne("2023-02-01T01:00:00Z", "X", 29_999), ligne("2023-02-01T02:00:00Z", "P", 90_000, { master_metadata_track_name: null })]);
    expect(reunir([f], [f.cle]).bilan).toMatchObject({ sansTitre: 1, courtes: 1, retenues: 120, juste: true });
  });
});

describe("noms", () => {
  it.each([
    ["2023 (1).json", "2023"],
    ["2023(2).json", "2023"],
    ["2023 - Copie.json", "2023"],
    ["2023 - Copie (2).json", "2023"],
    ["2023 copy.json", "2023"],
    ["2023 copy 2.json", "2023"],
    ["dossier/2023_1.json", "2023_1"],
  ])("%s", (nom, base) => expect(nomDeBase(nom)).toBe(base));

  it("repère un numéro sauté, sous les deux formes", () => {
    expect(indicesDeNom(["H_2024.json", "H_2024_2.json"])).toEqual(["H_2024_1"]);
    expect(indicesDeNom(["H_2024_1.json"])).toEqual(["H_2024"]);
    expect(indicesDeNom(["H_2024.json", "H_2024_1.json", "H_2025.json"])).toEqual([]);
    expect(indicesDeNom(["H_2021-2022_0.json", "H_2022_1.json", "H_2023-2024_3.json"])).toEqual(["n° 2"]);
  });
});

describe("contrôle entre fichiers", () => {
  it("1. même fichier deux fois, puis une copie « (1) »", () => {
    const seul = [fichier("2023.json", A)];
    const copies = [fichier("2023 (1).json", A), fichier("2023.json", A), fichier("2023.json", A)];
    expect(resultat(copies)).toEqual(resultat(seul));
    expect(controle(copies).questions).toEqual([]);
    expect(controle(copies).constats).toContainEqual({ type: "copie", nom: "2023 (1).json", de: "2023.json" });
  });

  it("2. même nom, contenus différents : question et trois réponses", () => {
    const f = [fichier("2023.json", A), fichier("2023 (1).json", B)];
    const [q] = controle(f).questions;
    expect(q.type).toBe("meme-nom");
    expect(controle(f).pret).toBe(false);
    const n = (r: string) => resultat(f, { [q.id]: r }).retenues;
    expect([n("deux"), n("premier"), n("second")]).toEqual([240, 120, 120]);
    expect(resultat(f, { [q.id]: "premier" })).toEqual(resultat([f[0]]));
    expect(resultat(f, { [q.id]: "second" })).toEqual(resultat([f[1]]));
    expect(controle(f, { [q.id]: "premier" }).pret).toBe(true);
  });

  it("3. 2024, 2024_1 à 2024_4 : acceptés sans question", () => {
    const f = ["", "_1", "_2", "_3", "_4"].map((s, i) => fichier(`2024${s}.json`, jours(`2024-0${i * 2 + 1}-01`, 60)));
    expect(controle(f)).toMatchObject({ questions: [], constats: [] });
    expect(resultat(f).retenues).toBe(300);
  });

  it("4. désordre, renommés ou dans un zip : mêmes résultats", () => {
    const f = [fichier("2023.json", A), fichier("2023_1.json", B)];
    expect(resultat([f[1], f[0]])).toEqual(resultat(f));
    expect(resultat([fichier("x.json", B), fichier("y.json", A)])).toEqual(resultat(f));
    const zip = zipSync({
      "S/2023_1.json": strToU8(JSON.stringify(B)),
      "S/2023.json": strToU8(JSON.stringify(A)),
      "S/LisezMoi.pdf": strToU8("%PDF"),
      "S/autre.zip": zipSync({}),
    });
    const entrees = ouvrirArchive(zip)!;
    const lus = entrees.flatMap((e) => ("octets" in e ? [fichier(e.nom, new TextDecoder().decode(e.octets))] : []));
    expect(resultat(lus)).toEqual(resultat(f));
    expect(entrees.flatMap((e) => ("raison" in e ? [e.raison] : [])).sort()).toEqual(["archive-imbriquee", "autre"]);
    expect(ouvrirArchive(strToU8("pas un zip"))).toBeNull();
  });

  it("5. trou de 60 jours ou plus : question, avec l'année manquante", () => {
    const f = [fichier("a.json", jours("2021-01-01", 365)), fichier("b.json", jours("2022-01-01", 365)), fichier("d.json", jours("2024-01-01", 60))];
    expect(controle(f).questions).toMatchObject([{ type: "trou", anneesManquantes: [2023], anneesPresentes: [2021, 2022, 2024] }]);
    expect(types([fichier("a.json", jours("2023-01-01", 10)), fichier("b.json", jours("2023-03-10", 10))])).toEqual([]);
    expect(types([fichier("a.json", jours("2023-01-01", 10)), fichier("b.json", jours("2023-03-11", 10))])).toEqual(["trou"]);
  });

  it("7. ancien export puis nouvel export plus complet", () => {
    const nouveau = [...A, ...B];
    expect(resultat([fichier("2023.json", A), fichier("2023.json", nouveau)])).toEqual(resultat([fichier("2023.json", nouveau)]));
    // Exports qui se recouvrent en partie : réunis sans question.
    const f = [fichier("2023.json", nouveau.slice(0, 150)), fichier("2023 (1).json", nouveau.slice(100))];
    expect(controle(f).questions).toEqual([]);
    expect(controle(f).constats).toMatchObject([{ type: "reunis", communes: 50 }]);
    expect(resultat(f).cles).toEqual(resultat([fichier("2023.json", nouveau)]).cles);
  });

  it("8. un fichier coupé ne bloque pas les autres", () => {
    const f = [fichier("2023.json", A), fichier("2024.json", JSON.stringify(B).slice(0, 500))];
    expect(f[1]).toMatchObject({ etat: "refuse", raison: "illisible" });
    expect(resultat(f)).toEqual(resultat([f[0]]));
  });

  it("9. deux historiques mélangés : question", () => {
    // La seconde personne écoute autre chose, une minute après le début de la première.
    const autre = jours("2023-01-01", 120, "Autre").map((l) => ({ ...l, ts: (l.ts as string).replace("12:00:00", "12:01:00") }));
    expect(types([fichier("moi.json", A), fichier("toi.json", autre)])).toEqual(["melange"]);
  });

  it("11. un titre en boucle garde toutes ses écoutes", () => {
    const boucle = ["14:02:10", "14:05:22", "14:08:34", "14:02:10"].map((h) => ligne(`2023-06-03T${h}Z`));
    const { bilan } = reunir([fichier("a.json", boucle)], []);
    expect(bilan.lues).toBe(0);
    const f = fichier("a.json", boucle);
    expect(reunir([f], [f.cle]).bilan).toMatchObject({ doublons: 1, retenues: 3 });
  });
});

describe.skipIf(!exportPresent)("contrôle de l'export réel", () => {
  let f: FichierValide[];
  beforeAll(() => {
    f = chargerExport();
  });
  it("6. complet : aucune question, et bilan exact", () => {
    const c = controle(f);
    expect(c).toMatchObject({ questions: [], constats: [], pret: true });
    expect(reunir(f, c.gardes).bilan).toMatchObject({
      lues: 75_624, doublons: 637, invalides: 0, sansTitre: 34, courtes: 25_659, retenues: 49_294, juste: true,
    });
  });
  it("5. chaque fichier du milieu retiré est signalé", () => {
    for (const x of f.slice(1, -1)) expect([x.nom, types(f.filter((y) => y !== x))]).toEqual([x.nom, ["trou"]]);
  });
  it("aucun fichier ne ressemble à un mélange", () => {
    const parts = f.map((x) => partSimultanee(x.ecoutes));
    expect(Math.max(...parts)).toBeGreaterThan(0.005);
    expect(Math.max(...parts)).toBeLessThan(0.0135);
  });
});
