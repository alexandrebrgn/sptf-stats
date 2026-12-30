import { expect, it } from "vitest";
import { construireHistorique } from "@/lib/historique/historique";
import { creerFuseau } from "@/lib/spotify/dates";
import { calculerAccueil } from "@/lib/stats/accueil";
import { calculerEvolution } from "@/lib/stats/evolution";
import { redecouvrir } from "@/lib/stats/redecouverte";

it("300 000 écoutes sur 15 ans : chaque calcul reste rapide", () => {
  const h = construireHistorique(
    Array.from({ length: 300_000 }, (_, i) => ({
      t: 1_293_840_000 + i * 1578, ms: 180_000, id: `t${i % 20_011}`, titre: `Titre ${i % 20_011}`,
      artiste: `Artiste ${i % 997}`, album: `Album ${i % 3001}`, plateforme: "iphone", pays: "FR",
    })),
  );
  const paris = creerFuseau("Europe/Paris");
  const temps: Record<string, number> = {};
  for (const [nom, calcul] of Object.entries({ accueil: calculerAccueil, evolution: calculerEvolution, redecouverte: redecouvrir })) {
    const debut = performance.now();
    calcul(h, h.plateformes, paris);
    temps[nom] = Math.round(performance.now() - debut);
  }
  // Large marge : ce test attrape un calcul qui explose, pas une machine lente.
  expect(Math.max(...Object.values(temps)), JSON.stringify(temps)).toBeLessThan(5000);
  if (process.env.SORTIE) console.info(JSON.stringify(temps));
});
