import type { SupabaseClient } from "@supabase/supabase-js";
import { remplacer, type Distant } from "@/lib/stockage/remplacer";
import { ComptesIndisponibles, SiteComplet, type Octets, type Profil, type Stockage } from "@/lib/stockage/types";

const SEAU = "historiques";
type Erreur = { message: string } | null;
/** Détail gardé en cause, jamais montré à la personne. */
const verifier = (e: Erreur) => {
  if (e) throw Object.assign(new ComptesIndisponibles(), { cause: e });
};

export function stockageSupabase(client: SupabaseClient, userId: string): Stockage {
  const fichiers = client.storage.from(SEAU);
  const distant: Distant = {
    async lister() {
      const { data, error } = await fichiers.list(userId);
      verifier(error);
      return (data ?? []).map((f) => `${userId}/${f.name}`);
    },
    async envoyer(chemin, octets) {
      verifier((await fichiers.upload(chemin, new Blob([octets], { type: "application/gzip" }), { contentType: "application/gzip" })).error);
    },
    async telecharger(chemin) {
      const { data, error } = await fichiers.download(chemin);
      verifier(error);
      return new Uint8Array(await data!.arrayBuffer());
    },
    async supprimer(chemins) {
      verifier((await fichiers.remove(chemins)).error);
    },
    async publier(chemin, attendu, imports) {
      const { data, error } = await client.rpc("publier_historique", { nouveau: chemin, attendu, nouveaux_imports: imports });
      verifier(error);
      return data as string | null;
    },
  };
  return {
    durable: true,
    async profil(): Promise<Profil> {
      const lire = () => client.from("profils").select("reglages, imports, fichier, taille_octets, maj_le").maybeSingle();
      let { data, error } = await lire();
      verifier(error);
      if (!data) {
        const place = await client.rpc("ouvrir_profil");
        verifier(place.error);
        if (!place.data) throw new SiteComplet();
        ({ data, error } = await lire());
        verifier(error);
      }
      if (!data) throw new ComptesIndisponibles();
      return { reglages: data.reglages, imports: data.imports, fichier: data.fichier, taille: data.taille_octets, majLe: data.maj_le };
    },
    lire: async (p) => (p.fichier ? distant.telecharger(p.fichier) : null),
    enregistrer: (octets: Octets, attendu, imports) =>
      remplacer(distant, octets, attendu, imports, `${userId}/historique.v1.${crypto.randomUUID()}.json.gz`),
    async enregistrerReglages(reglages) {
      verifier((await client.from("profils").update({ reglages }).eq("user_id", userId)).error);
    },
    async oublier() {
      // D'abord le profil : le fichier en vigueur n'est supprimable qu'une fois détaché.
      verifier((await client.rpc("oublier_historique")).error);
      const restes = await distant.lister();
      if (restes.length) await distant.supprimer(restes);
      if ((await distant.lister()).length) throw new Error("Certains fichiers n’ont pas été supprimés");
    },
  };
}
