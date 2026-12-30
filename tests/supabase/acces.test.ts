import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { administrateur, creerCompte, supabaseLocal, visiteur, type Local } from "./outils";

const local = supabaseLocal();
type Compte = Awaited<ReturnType<typeof creerCompte>>;

describe.skipIf(!local)("règles d'accès, avec deux comptes", () => {
  const l = local as Local;
  const gz = (t: string) => new Blob([t], { type: "application/gzip" });
  const seau = (c: Compte) => c.client.storage.from("historiques");
  const profil = async (c: Compte) => (await c.client.from("profils").select("*").single()).data!;
  const comptes: string[] = [];
  let a: Compte;
  let b: Compte;
  let deB: string;

  beforeAll(async () => {
    [a, b] = [await creerCompte(l), await creerCompte(l)];
    comptes.push(a.id, b.id);
    deB = `${b.id}/historique.v1.b.json.gz`;
    expect((await seau(b).upload(deB, gz("secret"))).error).toBeNull();
    const { data } = await b.client.rpc("publier_historique", { nouveau: deB, attendu: (await profil(b)).maj_le, nouveaux_imports: { fichiers: [] } });
    expect(data).toBeTruthy();
  });
  afterAll(async () => {
    const admin = administrateur(l);
    await admin.from("reglages_site").update({ comptes_max: 150 }).eq("id", true);
    for (const id of comptes) {
      const { data } = await admin.storage.from("historiques").list(id);
      if (data?.length) await admin.storage.from("historiques").remove(data.map((f) => `${id}/${f.name}`));
      await admin.auth.admin.deleteUser(id);
    }
  });

  it("A ne lit rien de B", async () => {
    expect((await a.client.from("profils").select("user_id")).data).toEqual([{ user_id: a.id }]);
    expect((await seau(a).download(deB)).error).toBeTruthy();
    expect((await seau(a).list(b.id)).data).toEqual([]);
    expect((await seau(a).createSignedUrl(deB, 60)).error).toBeTruthy();
  });

  it("A ne modifie rien de B", async () => {
    await a.client.from("profils").update({ reglages: { x: 1 } }).eq("user_id", b.id);
    expect((await profil(b)).reglages).toEqual({});
    expect((await seau(a).upload(`${b.id}/intrus.json.gz`, gz("x"))).error).toBeTruthy();
    expect((await seau(a).upload(deB, gz("x"), { upsert: true })).error).toBeTruthy();
    expect((await seau(a).move(deB, `${a.id}/vole.json.gz`)).error).toBeTruthy();
    expect((await seau(a).copy(deB, `${a.id}/copie.json.gz`)).error).toBeTruthy();
    const vol = await a.client.rpc("publier_historique", { nouveau: deB, attendu: (await profil(a)).maj_le, nouveaux_imports: {} });
    expect(vol.error).toBeTruthy();
  });

  it("A ne supprime rien de B", async () => {
    await seau(a).remove([deB]);
    await a.client.from("profils").delete().eq("user_id", b.id);
    expect(await (await seau(b).download(deB)).data!.text()).toBe("secret");
    expect((await profil(b)).fichier).toBe(deB);
  });

  it("un visiteur sans compte n'accède à rien", async () => {
    const v = visiteur(l);
    expect((await v.from("profils").select("*")).data ?? []).toEqual([]);
    expect((await v.storage.from("historiques").download(deB)).error).toBeTruthy();
    expect((await v.rpc("ouvrir_profil")).error).toBeTruthy();
    expect((await v.from("reglages_site").select("*")).data ?? []).toEqual([]);
  });

  it("B ne peut pas contourner les fonctions sur son propre profil", async () => {
    expect((await b.client.from("profils").update({ fichier: "x" }).eq("user_id", b.id)).error).toBeTruthy();
    expect((await b.client.from("reglages_site").update({ comptes_max: 9999 }).eq("id", true)).error).toBeTruthy();
  });

  it("le fichier en vigueur ne peut pas être supprimé, et une date périmée est refusée", async () => {
    await seau(b).remove([deB]);
    expect((await seau(b).download(deB)).error).toBeNull();
    const perime = await b.client.rpc("publier_historique", { nouveau: deB, attendu: "2020-01-01T00:00:00Z", nouveaux_imports: {} });
    expect(perime).toMatchObject({ data: null, error: null });
  });

  it("limite la taille, le type et le nombre de fichiers", async () => {
    const gros = new Blob([new Uint8Array(5 * 1024 ** 2 + 1)], { type: "application/gzip" });
    expect((await seau(a).upload(`${a.id}/gros.json.gz`, gros)).error).toBeTruthy();
    expect((await seau(a).upload(`${a.id}/page.html`, new Blob(["x"], { type: "text/html" }))).error).toBeTruthy();
    expect((await seau(a).upload(`${a.id}/1.json.gz`, gz("1"))).error).toBeNull();
    expect((await seau(a).upload(`${a.id}/2.json.gz`, gz("2"))).error).toBeNull();
    expect((await seau(a).upload(`${a.id}/3.json.gz`, gz("3"))).error).toBeTruthy();
  });

  it("ferme les inscriptions au nombre maximal de comptes", async () => {
    const admin = administrateur(l);
    const { count } = await admin.from("profils").select("*", { count: "exact", head: true });
    await admin.from("reglages_site").update({ comptes_max: count! }).eq("id", true);
    const c = await creerCompte(l, false);
    comptes.push(c.id);
    expect(await c.client.rpc("ouvrir_profil")).toMatchObject({ data: false, error: null });
    expect((await seau(c).upload(`${c.id}/1.json.gz`, gz("1"))).error).toBeTruthy();
    expect(await a.client.rpc("ouvrir_profil")).toMatchObject({ data: true });
    await admin.from("reglages_site").update({ comptes_max: count! + 1 }).eq("id", true);
    expect(await c.client.rpc("ouvrir_profil")).toMatchObject({ data: true });
  });
});
