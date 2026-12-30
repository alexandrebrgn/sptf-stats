import { expect, it } from "vitest";
import { creerExemple, GENRES_EXEMPLE } from "@/data/exemple";
import { construireHistorique } from "@/lib/historique/historique";
import { creerFuseau } from "@/lib/spotify/dates";
import type { FichierValide } from "@/lib/spotify/types";
import { calculerGenres } from "@/lib/stats/genres";
import { redecouvrir } from "@/lib/stats/redecouverte";
import { fichier } from "./fabrique";

it("l'exemple remplit toutes les pages, et reste le même", () => {
  const maintenant = Date.UTC(2026, 11, 1);
  const lignes = creerExemple(maintenant);
  expect(creerExemple(maintenant)).toEqual(lignes);
  const f = fichier("exemple.json", lignes) as FichierValide;
  const h = construireHistorique(f.ecoutes);
  const r = redecouvrir(h, h.plateformes, creerFuseau("UTC"));
  expect(r.disparus.length).toBeGreaterThanOrEqual(5);
  expect(calculerGenres(h, h.plateformes, GENRES_EXEMPLE).couverture).toBe(1);
  expect([f.invalides, h.plateformes.length]).toEqual([0, 3]);
});
