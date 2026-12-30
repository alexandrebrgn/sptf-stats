import { expect, test } from "@playwright/test";
import { deposer, inventer, largeurDepassee } from "./outils";

test("du dépôt aux stats, sans aucun envoi", async ({ page }) => {
  const erreurs: string[] = [];
  const envois: string[] = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.on("console", (m) => m.type() === "error" && erreurs.push(m.text()));
  page.on("request", (r) => r.method() !== "GET" && envois.push(r.url()));

  await page.goto("/");
  await page.getByRole("link", { name: "Déposer mes fichiers" }).click();
  const a = inventer("2023.json", "2023-01-01T06:00:00Z", 200);
  await deposer(page, [a, { ...a, name: "2023 (1).json" }]);
  await expect(page.getByText("« 2023 (1).json » est une copie de « 2023.json », je l’ai ignorée.")).toBeVisible();
  expect(await largeurDepassee(page)).toBe(0);
  await page.getByRole("button", { name: "C’est complet, analyser" }).click();
  await expect(page.getByRole("heading", { name: "800 écoutes prêtes" })).toBeVisible();

  await page.getByRole("link", { name: "Choisir les plateformes" }).click();
  const cast = page.getByRole("checkbox", { name: /Cast/ });
  await expect(cast).toBeChecked();
  await cast.click();
  await expect(page.getByText("écoutes gardées sur 800")).toBeVisible();
  const ios = page.getByRole("checkbox", { name: /iPhone/ });
  await ios.click();
  await expect(page.getByRole("button", { name: "Garde au moins une plateforme" })).toBeDisabled();
  await ios.click();
  expect(await largeurDepassee(page)).toBe(0);
  await page.getByRole("button", { name: "Découvrir mes stats" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Sept mois d’écoute");
  await page.getByRole("slider", { name: /Disque/ }).press("Home");
  await expect(page.getByText("1er janvier 2023 : 2 écoutes")).toBeVisible();
  expect(await largeurDepassee(page)).toBe(0);
  expect(await page.evaluate(async () => [localStorage.length, (await indexedDB.databases()).length])).toEqual([0, 0]);
  expect({ erreurs, envois }).toEqual({ erreurs: [], envois: [] });
});

test("un trou et un fichier abîmé sont signalés", async ({ page }) => {
  await page.goto("/import");
  const coupe = { ...inventer("2025.json", "2025-01-01T06:00:00Z", 5) };
  coupe.buffer = coupe.buffer.subarray(0, 300);
  await deposer(page, [inventer("2022.json", "2022-01-01T06:00:00Z", 360), inventer("2024.json", "2024-01-01T06:00:00Z", 30), coupe]);
  await expect(page.getByText("Tu as 2022 et 2024, mais pas 2023.")).toBeVisible();
  await expect(page.getByText("Fichier abîmé ou incomplet")).toBeVisible();
  await expect(page.getByRole("button", { name: "Encore 1 question" })).toBeDisabled();
  await page.getByRole("button", { name: "C’est normal" }).click();
  await expect(page.getByRole("button", { name: "C’est complet, analyser" })).toBeEnabled();
});
