import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { deposer, inventer, largeurDepassee } from "./outils";

/** Captures locales avec l'export réel, dans un dossier ignoré par Git. À lancer avec CAPTURES=1. */
const DOSSIER = join(homedir(), "Downloads/my_spotify_data/Spotify Extended Streaming History");
test.skip(!process.env.CAPTURES || !existsSync(DOSSIER), "captures à la demande");

test("captures", async ({ page }, info) => {
  const photo = (nom: string, fullPage = true) => page.screenshot({ path: `captures/${info.project.name}-${nom}.png`, fullPage });
  await page.goto("/");
  await page.waitForTimeout(1200);
  await photo("0-bienvenue");
  await page.goto("/import");
  await page.waitForTimeout(600);
  const debut = Date.now();
  await deposer(page, readdirSync(DOSSIER).map((n) => join(DOSSIER, n)));
  await expect(page.getByRole("button", { name: "C’est complet, analyser" })).toBeEnabled({ timeout: 20_000 });
  const lecture = Date.now() - debut;
  await photo("1-import");
  await page.getByRole("button", { name: "C’est complet, analyser" }).click();
  await expect(page.getByRole("heading", { name: /49.294 écoutes prêtes/ })).toBeVisible({ timeout: 20_000 });
  console.log(`${info.project.name} : lecture et contrôle ${lecture} ms, total ${Date.now() - debut} ms`);
  await photo("2-bilan");
  await page.getByRole("link", { name: "Choisir les plateformes" }).click();
  for (const p of [/Cast/, /Linux/, /Inconnu/]) await page.getByRole("checkbox", { name: p }).click();
  await expect(page.getByText(/36.965/)).toBeVisible();
  await page.waitForTimeout(500);
  await photo("3-plateformes");
  await page.getByRole("button", { name: "Découvrir mes stats" }).click();
  await page.waitForTimeout(2500);
  await photo("4-accueil-haut", false);
  for (let y = 0; y < 6000; y += 500) {
    await page.evaluate((v) => scrollTo(0, v), y);
    await page.waitForTimeout(150);
  }
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(300);
  await photo("5-accueil");
  expect(await largeurDepassee(page)).toBe(0);
  for (const [i, lien] of ["Titres", "Artistes", "Évolution", "Redécouverte", "Genres", "Moments"].entries()) {
    await page.getByRole("navigation", { name: "Pages", exact: true }).getByRole("link", { name: lien, exact: true }).click();
    await page.waitForTimeout(1300);
    await photo(`${6 + i}-${lien.normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase()}`, lien !== "Titres" && lien !== "Artistes" && lien !== "Genres");
    expect(await largeurDepassee(page), lien).toBe(0);
  }
});

for (const [nom, debut, jours] of [["15-ans", "2010-03-01T06:00:00Z", 5400], ["un-mois", "2026-05-03T06:00:00Z", 28]] as const) {
  test(`profil inventé : ${nom}`, async ({ page }, info) => {
    if (info.project.name === "telephone") await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/import");
    await deposer(page, [inventer("a.json", debut, jours)]);
    await page.getByRole("button", { name: "C’est complet, analyser" }).click({ timeout: 15_000 });
    await page.getByRole("link", { name: "Choisir les plateformes" }).click();
    await page.getByRole("button", { name: "Découvrir mes stats" }).click();
    await page.waitForTimeout(2200);
    await page.screenshot({ path: `captures/${info.project.name}-profil-${nom}.png` });
    expect(await largeurDepassee(page)).toBe(0);
  });
}
