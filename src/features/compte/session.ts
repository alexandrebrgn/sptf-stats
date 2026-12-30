"use client";

import type { User } from "@supabase/supabase-js";
import { fuseauDuNavigateur, SANS_PREFERENCES, useEtat } from "@/features/etat";
import { copieLocale, toutEffacer, transfert } from "@/lib/stockage/local";
import { stockageMemoire } from "@/lib/stockage/memoire";
import { Conflit, type FichierImporte, type Imports, type Profil, type Reglages, SiteComplet, type Stockage } from "@/lib/stockage/types";
import { comptesConfigures } from "@/lib/supabase/configuration";
import { demander } from "@/workers/client";

/** Chargé seulement si besoin : le mode invité ne dépend pas de Supabase. */
const client = async () => (await import("@/lib/supabase/client")).supabase();

let stockage: Stockage = stockageMemoire;
const { getState: lire, setState: ecrire } = useEtat;
const fuseau = () => lire().fuseau ?? fuseauDuNavigateur();

const DELAI = 15_000;
/** Un projet en pause peut ne jamais répondre. */
const avecDelai = <T,>(p: Promise<T>) =>
  Promise.race([p, new Promise<never>((_, ko) => setTimeout(() => ko(new Error("Pas de réponse")), DELAI))]);

const VIDE = {
  profil: null,
  sauvegarde: "aucune",
  messageSauvegarde: null,
  nonEnregistre: false,
  remplacer: false,
  ajout: null,
  importes: [],
  repris: [],
  nouvelles: [],
  fichiers: [],
  reponses: {},
  controle: null,
  bilan: null,
  plateformes: [],
  choix: [],
  choixValide: false,
  accueil: null,
  preferences: SANS_PREFERENCES,
  exemple: false,
} as const;

async function toutVider() {
  await demander("vider", {});
  await toutEffacer();
  // Copies neuves : l'état ne doit pas partager ces tableaux.
  ecrire(structuredClone(VIDE) as unknown as Partial<ReturnType<typeof lire>>);
}

/** Ouvre le compte et affiche l'historique enregistré, sans toucher aux stats déjà à l'écran. */
async function ouvrirCompte(user: User, garderEcran: boolean) {
  const { stockageSupabase } = await import("@/lib/supabase/stockage");
  const s = stockageSupabase(await client(), user.id);
  const copie = await copieLocale.lire(user.id).catch(() => undefined);
  let profil: Profil;
  try {
    profil = await avecDelai(s.profil());
  } catch (e) {
    if (e instanceof SiteComplet) {
      await (await client()).auth.signOut({ scope: "local" });
      return ecrire({ compte: { etat: "complet" } });
    }
    ecrire({ compte: { etat: "indisponible", id: user.id } });
    if (copie && !garderEcran && !lire().fichiers.length) await afficher(copie.octets, copie.profil);
    return;
  }
  stockage = s;
  try {
    let octets = copie?.profil.majLe === profil.majLe ? copie.octets : null;
    if (!octets && (octets = await s.lire(profil))) {
      await copieLocale.ecrire({ userId: user.id, profil, octets }).catch(() => {});
    }
    ecrire({ compte: { etat: "connecte", id: user.id, email: user.email ?? "" }, profil });
    // Chargé même si l'écran est déjà occupé : il sert de base au contrôle du prochain import.
    if (octets) await afficher(octets, profil);
  } catch {
    ecrire({ compte: { etat: "indisponible", id: user.id } });
  }
}

async function afficher(octets: Uint8Array<ArrayBuffer>, profil: Profil) {
  if (profil.reglages.fuseau) ecrire({ fuseau: profil.reglages.fuseau });
  reprendrePreferences(profil.reglages);
  const reponses = Object.fromEntries((profil.imports.trous ?? []).map((id) => [id, "normal"]));
  const plateformes = await demander("charger", { octets, fuseau: fuseau() });
  // Des fichiers déposés pendant le chargement sont gardés, et revérifiés avec l'historique du compte.
  const enAttente = lire().fichiers.length > 0;
  ecrire((e) => ({ profil, reponses: { ...reponses, ...e.reponses }, nonEnregistre: enAttente, bilan: null }));
  await lire().afficher(plateformes, profil.reglages.plateformes);
  if (enAttente) await lire().verifier();
}

/** Réunit avec les choix déjà faits à l'écran. */
function reprendrePreferences({ genres = {}, masques = [], aReecouter = [] }: Reglages) {
  const { preferences: p } = lire();
  ecrire({
    preferences: {
      genres: { ...genres, ...p.genres },
      masques: [...new Set([...masques, ...p.masques])],
      aReecouter: [...new Set([...aReecouter, ...p.aReecouter])],
    },
  });
}

let demarrage: Promise<void> | null = null;
/** À l'ouverture du site : reprend la session, et efface un transfert abandonné. */
export function demarrer() {
  return (demarrage ??= (async () => {
    if (!comptesConfigures) return ecrire({ compte: { etat: "aucun" } });
    await transfert.reprendre().catch(() => {});
    try {
      const { data } = await avecDelai((await client()).auth.getSession());
      if (!data.session) return ecrire({ compte: { etat: "aucun" } });
      await ouvrirCompte(data.session.user, false);
    } catch {
      ecrire({ compte: { etat: "indisponible" } });
    }
  })());
}

export async function seConnecter() {
  const s = lire();
  try {
    if (s.plateformes.length && s.nonEnregistre) {
      await transfert.garder({
        octets: await demander("exporter", {}),
        reglages: reglagesActuels(),
        imports: { fichiers: s.importes, trous: trousNormaux() },
      });
    }
    ecrire({ enPartance: true });
    const { error } = await (await client()).auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/compte/retour` },
    });
    if (error) throw error;
  } catch {
    await transfert.reprendre().catch(() => {});
    ecrire({ enPartance: false, compte: { etat: "indisponible" } });
  }
}

let retour: Promise<string> | null = null;
/** Retour de Google. Renvoie la page à ouvrir. L'historique mis de côté est effacé dans tous les cas. */
export function terminerConnexion(params: URLSearchParams): Promise<string> {
  return (retour ??= (async () => {
    // L'accueil ne doit pas relancer un démarrage qui effacerait ce qu'on est en train de reprendre.
    demarrage = Promise.resolve();
    const garde = await transfert.reprendre().catch(() => undefined);
    let user: User | null = null;
    const code = params.get("code");
    if (code) {
      try {
        const { data } = await avecDelai((await client()).auth.exchangeCodeForSession(code));
        user = data.user;
      } catch {
        user = null;
      }
    }
    if (user) await ouvrirCompte(user, Boolean(garde));
    else ecrire({ compte: { etat: "aucun" }, messageSauvegarde: "La connexion n’a pas abouti." });
    if (!garde) return "/compte";

    const dejaEnregistre = Boolean(lire().profil?.fichier);
    ecrire((e) => ({
      repris: garde.imports.fichiers ?? [],
      nonEnregistre: true,
      reponses: { ...Object.fromEntries((garde.imports.trous ?? []).map((id) => [id, "normal"])), ...e.reponses },
    }));
    reprendrePreferences(garde.reglages);
    if (garde.reglages.fuseau) await lire().changerFuseau(garde.reglages.fuseau);
    ecrire({ fichiers: await demander("recevoir", { octets: garde.octets }) });
    // Un historique existe déjà : la personne vérifie d'abord ce que la réunion change.
    await lire().verifier();
    if (dejaEnregistre || !lire().controle?.pret) return "/import";
    await lire().analyser();
    await lire().afficher(lire().plateformes, garde.reglages.plateformes);
    if (user && lire().compte.etat === "connecte") void enregistrer();
    return user ? "/" : "/compte";
  })());
}

const trousNormaux = () => {
  const { reponses, profil } = lire();
  const confirmes = Object.keys(reponses).filter((id) => id.startsWith("trou:") && reponses[id] === "normal");
  return [...new Set([...(profil?.imports.trous ?? []), ...confirmes])];
};

function reglagesActuels(): Reglages {
  const { plateformes, choix, choixValide, profil, fuseau: f, preferences } = lire();
  return {
    ...profil?.reglages,
    ...preferences,
    ...(f && { fuseau: f }),
    ...(choixValide && {
      plateformes: {
        ...profil?.reglages.plateformes,
        ...Object.fromEntries(plateformes.map((p) => [p.nom, choix.includes(p.nom)])),
      },
    }),
  };
}

const TAILLE_MAX = 5 * 1024 ** 2;
const ESSAIS = 3;

/** Enregistre en arrière-plan. Un échec ne bloque rien : les stats restent à l'écran. */
export async function enregistrer() {
  const { compte, sauvegarde, bilan } = lire();
  // Sans bilan, les fichiers déposés n'ont pas été contrôlés : rien à enregistrer.
  if (compte.etat !== "connecte" || sauvegarde === "en-cours" || !bilan || lire().exemple) return;
  ecrire({ sauvegarde: "en-cours", messageSauvegarde: null });
  try {
    let profil = lire().profil!;
    const { importes, remplacer } = lire();
    const reunirListes = (p: Profil): Imports => {
      const avant: FichierImporte[] = remplacer ? [] : (p.imports.fichiers ?? []);
      return {
        trous: trousNormaux(),
        fichiers: [...avant.filter((a) => !importes.some((b) => a.empreinte === b.empreinte)), ...importes],
      };
    };
    for (let essai = 1; ; essai++) {
      const octets = await demander("exporter", {});
      if (octets.length > TAILLE_MAX) throw new Error("Ton historique dépasse la taille maximale de 5 Mo.");
      try {
        profil = await stockage.enregistrer(octets, profil, reunirListes(profil));
        await copieLocale.ecrire({ userId: compte.id, profil, octets }).catch(() => {});
        break;
      } catch (e) {
        if (!(e instanceof Conflit) || essai === ESSAIS) throw e;
        if (remplacer) {
          // La personne décide : « Réessayer » remplacera cette version plus récente.
          ecrire({ profil: await stockage.profil() });
          throw e;
        }
        // Un autre onglet a enregistré entre-temps : on réunit au lieu d'écraser.
        profil = await stockage.profil();
        const distant = await stockage.lire(profil);
        if (distant) {
          const plateformes = await demander("reunir", { octets: distant, fuseau: fuseau() });
          const { choix, choixValide, plateformes: avant } = lire();
          if (choixValide) await lire().afficher(plateformes, Object.fromEntries(avant.map((p) => [p.nom, choix.includes(p.nom)])));
          else ecrire({ plateformes });
        }
      }
    }
    await demander("valider", {});
    ecrire({ profil, sauvegarde: "faite", nonEnregistre: false, fichiers: [], controle: null, remplacer: false, importes: [], repris: [] });
    await enregistrerReglages();
  } catch (e) {
    ecrire({ sauvegarde: "echec", messageSauvegarde: e instanceof Error ? e.message : "Erreur inconnue" });
  }
}

async function enregistrerReglages() {
  const { profil, compte } = lire();
  if (!profil?.fichier || compte.etat !== "connecte") return;
  const reglages = reglagesActuels();
  if (JSON.stringify(reglages) === JSON.stringify(profil.reglages)) return;
  await stockage.enregistrerReglages(reglages);
  ecrire({ profil: { ...lire().profil!, reglages } });
}

/** Garde le choix des plateformes et le fuseau, peu après le dernier clic. */
export function suivreReglages() {
  let attente: ReturnType<typeof setTimeout> | undefined;
  const arreter = useEtat.subscribe((s, avant) => {
    if (s.choix === avant.choix && s.choixValide === avant.choixValide && s.fuseau === avant.fuseau && s.preferences === avant.preferences) return;
    clearTimeout(attente);
    attente = setTimeout(() => void enregistrerReglages().catch(() => {}), 700);
  });
  return () => {
    clearTimeout(attente);
    arreter();
  };
}

export async function seDeconnecter() {
  await enregistrerReglages().catch(() => {});
  await (await client()).auth.signOut({ scope: "local" });
  await oublierSession();
}

async function oublierSession() {
  stockage = stockageMemoire;
  await toutVider();
  ecrire({ compte: { etat: "aucun" } });
}

/** Déconnexion faite dans un autre onglet : ne rien laisser à l'écran. */
export async function suivreDeconnexion() {
  if (!comptesConfigures) return () => {};
  const { data } = (await client()).auth.onAuthStateChange((evenement) => {
    if (evenement === "SIGNED_OUT" && lire().compte.etat === "connecte") void oublierSession();
  });
  return () => data.subscription.unsubscribe();
}

export async function supprimerDonnees() {
  await stockage.oublier();
  await toutVider();
  ecrire({ profil: await stockage.profil() });
}

export async function supprimerCompte() {
  const c = await client();
  const { data } = await c.auth.getSession();
  const r = await fetch("/api/compte", { method: "DELETE", headers: { Authorization: `Bearer ${data.session?.access_token}` } });
  if (!r.ok) throw new Error("La suppression n’a pas abouti");
  await c.auth.signOut({ scope: "local" });
  await oublierSession();
}

/** Toutes les données du compte, dans un fichier lisible. */
export async function telechargerDonnees() {
  const { profil, compte } = lire();
  if (!profil || compte.etat !== "connecte") return;
  const octets = await stockage.lire(profil);
  const historique = octets
    ? await new Response(new Blob([octets]).stream().pipeThrough(new DecompressionStream("gzip"))).json()
    : null;
  const contenu = { email: compte.email, reglages: profil.reglages, imports: profil.imports, historique };
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(new Blob([JSON.stringify(contenu)], { type: "application/json" }));
  lien.download = "mes-donnees.json";
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 10_000);
}
