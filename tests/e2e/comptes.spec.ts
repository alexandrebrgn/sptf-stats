import { expect, test, type Page } from "@playwright/test";
import { administrateur, creerCompte, supabaseLocal, type Local } from "../supabase/outils";
import { deposer, inventer } from "./outils";

/** Contre le Supabase local. Lancer avec « npm run test:comptes ». */
const local = process.env.COMPTES ? supabaseLocal() : null;
test.skip(!local, "Supabase local non démarré");
const l = local as Local;
type Compte = Awaited<ReturnType<typeof creerCompte>>;

let c: Compte;
test.beforeEach(async () => {
  c = await creerCompte(l, false);
});
test.afterEach(async () => {
  const admin = administrateur(l);
  const seau = admin.storage.from("historiques");
  const { data } = await seau.list(c.id);
  if (data?.length) await seau.remove(data.map((f) => `${c.id}/${f.name}`));
  await admin.auth.admin.deleteUser(c.id);
});

const CLE = "sb-127-auth-token";
const ouvrirSession = async (page: Page) => {
  await page.goto("/confidentialite");
  await page.evaluate(([k, s]) => localStorage.setItem(k, s), [CLE, JSON.stringify(c.session)]);
};
const importer = async (page: Page, ...f: Parameters<typeof deposer>[1] extends infer T ? (T extends (infer U)[] ? U[] : never) : never) => {
  await page.goto("/import");
  await expect(page.getByText(/Tes fichiers restent|est enregistré dans/)).toBeVisible();
  await deposer(page, f as never);
  await page.getByRole("button", { name: "C’est complet, analyser" }).click();
};
const basesLocales = (page: Page) =>
  page.evaluate(async () => {
    if (!(await indexedDB.databases()).length) return { copie: 0, transfert: 0 };
    return new Promise<{ copie: number; transfert: number }>((ok) => {
      const r = indexedDB.open("stats-ecoute");
      r.onsuccess = () => {
        const t = r.result.transaction(["copie", "transfert"]);
        const a = t.objectStore("copie").count();
        const b = t.objectStore("transfert").count();
        t.oncomplete = () => {
          r.result.close();
          ok({ copie: a.result, transfert: b.result });
        };
      };
    });
  });
/** Remplace l'écran de Google : revient tout de suite avec la vraie session du compte de test. */
const simulerGoogle = async (page: Page, retour: string) => {
  await page.route("**/auth/v1/authorize**", (r) => {
    const cible = new URL(r.request().url()).searchParams.get("redirect_to")!;
    return r.fulfill({ status: 302, headers: { location: `${cible}?${retour}` } });
  });
  await page.route("**/auth/v1/token?grant_type=pkce", (r) => r.fulfill({ json: c.session, headers: { "access-control-allow-origin": "*" } }));
};

const A = inventer("2023.json", "2023-01-01T06:00:00Z", 100);
const B = inventer("2023_1.json", "2023-04-11T06:00:00Z", 50);

test("importer, enregistrer, actualiser, compléter, supprimer le compte", async ({ page }) => {
  await ouvrirSession(page);
  await importer(page, A);
  await expect(page.getByText("Ton historique d’écoute sera envoyé")).toBeVisible();
  await page.getByRole("link", { name: "Enregistrer et continuer" }).click();
  await expect(page.getByText("Ton historique est enregistré.")).toBeVisible();
  await page.getByRole("checkbox", { name: /Cast/ }).click();
  await page.getByRole("button", { name: "Découvrir mes stats" }).click();
  await expect(page.getByText("300", { exact: true }).first()).toBeAttached();
  await page.waitForTimeout(1200);

  await page.reload();
  await expect(page.getByRole("slider", { name: /Disque/ })).toBeVisible();
  await expect(page.getByText("300", { exact: true }).first()).toBeAttached();

  await importer(page, A, B);
  await expect(page.getByText("+ 200 écoutes, du 11 avril 2023 au 31 mai 2023.")).toBeVisible();
  await page.getByRole("link", { name: "Enregistrer et continuer" }).click();
  await expect(page.getByText("Ton historique est enregistré.")).toBeVisible();

  const admin = administrateur(l);
  expect((await admin.storage.from("historiques").list(c.id)).data).toHaveLength(1);
  await page.goto("/compte");
  await expect(page.getByText("2023_1.json")).toBeVisible();
  const telechargement = page.waitForEvent("download");
  await page.getByRole("button", { name: "Télécharger mes données" }).click();
  expect((await telechargement).suggestedFilename()).toBe("mes-donnees.json");

  await page.getByRole("button", { name: "Supprimer mon compte" }).click();
  await page.getByRole("button", { name: "Oui, supprimer définitivement" }).click();
  await expect(page.getByRole("button", { name: /Se connecter avec Google/ })).toBeVisible();
  expect((await admin.auth.admin.getUserById(c.id)).data.user).toBeNull();
  expect((await admin.storage.from("historiques").list(c.id)).data).toEqual([]);
  expect(await basesLocales(page)).toEqual({ copie: 0, transfert: 0 });
});

test("un invité se connecte sans redéposer ses fichiers, puis se déconnecte", async ({ page }) => {
  await simulerGoogle(page, "code=essai");
  await importer(page, A);
  await page.getByRole("link", { name: "Choisir les plateformes" }).click();
  await page.getByRole("checkbox", { name: /Cast/ }).click();
  await page.getByRole("button", { name: "Découvrir mes stats" }).click();
  await page.getByRole("link", { name: "Enregistrer mes stats" }).click();
  await page.getByRole("button", { name: "Se connecter avec Google et enregistrer" }).click();
  await expect(page.getByText("Ton historique est enregistré.")).toBeVisible();
  await expect(page.getByRole("slider", { name: /Disque/ })).toBeVisible();
  await expect(page.getByText("300", { exact: true }).first()).toBeAttached();
  expect(await basesLocales(page)).toEqual({ copie: 1, transfert: 0 });

  await page.getByRole("link", { name: "Compte" }).click();
  await expect(page.getByText("2023.json")).toBeVisible();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("button", { name: "Se connecter avec Google" })).toBeVisible();
  expect(await basesLocales(page)).toEqual({ copie: 0, transfert: 0 });
});

test("connexion annulée : les stats restent, la mise de côté est effacée", async ({ page }) => {
  await simulerGoogle(page, "error=access_denied");
  await importer(page, A);
  await page.getByRole("link", { name: "Enregistrer mes stats" }).click();
  await page.getByRole("button", { name: "Se connecter avec Google et enregistrer" }).click();
  await expect(page.getByText("La connexion n’a pas abouti.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Enregistre tes stats" })).toBeVisible();
  expect(await basesLocales(page)).toEqual({ copie: 0, transfert: 0 });
});

test("envoi coupé : rien n'est perdu, et réessayer suffit", async ({ page }) => {
  await ouvrirSession(page);
  await page.route("**/storage/v1/object/historiques/**", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
  await importer(page, A);
  await page.getByRole("link", { name: "Enregistrer et continuer" }).click();
  await expect(page.getByText("Tes stats n’ont pas été enregistrées")).toBeVisible();
  await page.unroute("**/storage/v1/object/historiques/**");
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByText("Ton historique est enregistré.")).toBeVisible();
});

test("Supabase en panne : le mode invité fonctionne", async ({ page }) => {
  await ouvrirSession(page);
  await page.route("http://127.0.0.1:54321/**", (r) => r.abort());
  await page.goto("/compte");
  await expect(page.getByText("Les comptes sont momentanément indisponibles")).toBeVisible({ timeout: 15_000 });
  await importer(page, A);
  await page.getByRole("link", { name: "Choisir les plateformes" }).click();
  await page.getByRole("button", { name: "Découvrir mes stats" }).click();
  await expect(page.getByRole("slider", { name: /Disque/ })).toBeVisible();
});
