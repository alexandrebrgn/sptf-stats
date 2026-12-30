import { writeFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { deposer, inventer, largeurDepassee } from "./outils";

const menu = (page: Page, nom: string) =>
  page.getByRole("navigation", { name: "Pages", exact: true }).getByRole("link", { name: nom, exact: true }).click();
const exemple = async (page: Page) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Voir un exemple" }).click();
  await expect(page.getByText("Tu regardes un exemple")).toBeVisible();
  await expect(page.getByRole("slider", { name: /Disque/ })).toBeVisible();
};

test("toutes les pages s'affichent avec l'exemple, sans rien envoyer ni déborder", async ({ page }) => {
  const erreurs: string[] = [];
  const envois: string[] = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.on("console", (m) => m.type() === "error" && erreurs.push(m.text()));
  page.on("request", (r) => r.method() !== "GET" && envois.push(r.url()));
  await exemple(page);
  for (const [lien, titre] of [["Titres", /Titres/], ["Artistes", /Artistes/], ["Albums", /Albums/], ["Évolution", /Évolution/], ["Redécouverte", /Redécouverte/], ["Genres", /./], ["Moments", /Moments/]] as const) {
    await menu(page, lien);
    await expect(page.getByRole("heading", { level: 1, name: titre })).toBeVisible();
    await page.waitForTimeout(300);
    expect(await largeurDepassee(page), lien).toBe(0);
  }
  expect([erreurs, envois]).toEqual([[], []]);
  await page.getByRole("button", { name: "Quitter l’exemple" }).click();
  await menu(page, "Accueil");
  await expect(page.getByRole("button", { name: "Voir un exemple" })).toBeVisible();
});

test("classement : période, recherche, fiche et retour arrière", async ({ page }) => {
  await exemple(page);
  await menu(page, "Titres");
  await expect(page.getByText("Page 1 sur 3")).toBeVisible();
  await page.getByLabel("Période").selectOption({ index: 1 });
  await expect(page).toHaveURL(/periode=\d{4}/);
  await page.getByLabel("Rechercher").fill("orage tranquille");
  await expect(page).toHaveURL(/q=orage/);
  await expect(page.getByRole("main").getByRole("button", { name: "Orage Tranquille" }).first()).toBeVisible();
  await page.getByRole("main").getByRole("listitem").first().getByRole("button").first().click();
  const fiche = page.getByRole("dialog");
  await expect(fiche.getByText("Première écoute")).toBeVisible();
  await fiche.getByRole("button", { name: "Orage Tranquille" }).click();
  await expect(fiche.getByRole("heading", { name: "Orage Tranquille" })).toBeVisible();
  await fiche.getByLabel("Style de cet artiste").selectOption("Soul");
  await page.goBack();
  await expect(fiche.getByText("Autres titres")).toBeVisible();
  await page.goBack();
  await expect(fiche).toBeHidden();
  await expect(page).toHaveURL(/q=orage/);
});

test("Redécouverte : ne plus proposer, à réécouter, liste et filtres", async ({ page }) => {
  await exemple(page);
  await menu(page, "Redécouverte");
  const compte = page.getByText(/^\d+ titres retrouvés$/);
  await expect(compte).toBeVisible();
  const avant = parseInt((await compte.textContent())!);
  await page.getByRole("button", { name: "À réécouter" }).click();
  await page.getByRole("button", { name: "Suivant" }).click();
  await expect(page.getByText(`Carte 2 sur ${avant}`)).toBeVisible();
  await page.getByRole("button", { name: "Ne plus proposer" }).click();
  await expect(page.getByText(`${avant - 1} titres retrouvés`)).toBeVisible();
  await page.getByLabel("Tes choix").selectOption("reecouter");
  await expect(page.getByText("1 titre retrouvé")).toBeVisible();
  await page.getByLabel("Tes choix").selectOption("");
  await page.getByRole("button", { name: "Liste", exact: true }).click();
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(avant - 1);
});

test("genres : liste déroulante et adresse", async ({ page }) => {
  await exemple(page);
  await menu(page, "Genres");
  await page.getByRole("main").getByLabel("Style").selectOption("Soul");
  await expect(page).toHaveURL(/style=Soul/);
  await expect(page.getByRole("heading", { level: 1, name: "Soul" })).toBeVisible();
});

test("décocher une plateforme change toutes les pages, la recocher redonne tout", async ({ page }) => {
  await exemple(page);
  await menu(page, "Artistes");
  const premier = page.getByRole("main").getByRole("listitem").first();
  await expect(page.getByRole("heading", { level: 1, name: /Artistes/ })).toBeVisible();
  await expect(premier).toBeVisible();
  const avant = await premier.textContent();
  for (const attendu of ["autre", "même"] as const) {
    await menu(page, "Plateformes");
    await page.getByRole("checkbox", { name: /Android/ }).click();
    await menu(page, "Artistes");
    if (attendu === "même") await expect(premier).toHaveText(avant!);
    else await expect(premier).not.toHaveText(avant!);
  }
});

test("300 000 lignes, iPhone uniquement : la page ne se fige pas", async ({ page }, info) => {
  test.setTimeout(60_000);
  const gros = JSON.parse(inventer("gros.json", "2011-01-01T00:00:00Z", 75_000).buffer.toString()) as { ts: string; platform: string; master_metadata_track_name: string; spotify_track_uri: string }[];
  const pas = (Date.UTC(2026, 0, 1) - Date.UTC(2011, 0, 1)) / gros.length;
  gros.forEach((l, i) => {
    l.ts = new Date(Date.UTC(2011, 0, 1) + i * pas).toISOString().slice(0, 19) + "Z";
    l.platform = "iOS 17.1 (iPhone14,5)";
    l.master_metadata_track_name = `Titre ${i % 20011}`;
    l.spotify_track_uri = `spotify:track:t${i % 20011}`;
  });
  await page.goto("/import");
  // Plus longue pause du fil principal pendant tout le parcours.
  await page.evaluate(() => {
    const w = window as unknown as { pause: number };
    w.pause = 0;
    let avant = performance.now();
    setInterval(() => {
      const t = performance.now();
      w.pause = Math.max(w.pause, t - avant);
      avant = t;
    }, 20);
  });
  const parts = [0, 1, 2, 3].map((k) => {
    const chemin = info.outputPath(`partie ${k}.json`);
    writeFileSync(chemin, JSON.stringify(gros.slice(k * 75_000, (k + 1) * 75_000)));
    return chemin;
  });
  const debut = Date.now();
  await deposer(page, parts);
  await page.getByRole("button", { name: "C’est complet, analyser" }).click({ timeout: 40_000 });
  await page.getByRole("link", { name: "Choisir les plateformes" }).click({ timeout: 40_000 });
  const total = Date.now() - debut;
  await expect(page.getByRole("checkbox")).toHaveCount(1);
  await page.getByRole("button", { name: "Découvrir mes stats" }).click();
  await expect(page.getByRole("slider", { name: /Disque/ })).toBeVisible();
  const pause = await page.evaluate(() => (window as unknown as { pause: number }).pause);
  console.log(`300 000 lignes : ${total} ms, plus longue pause ${Math.round(pause)} ms`);
  expect(pause).toBeLessThan(1000);
});
