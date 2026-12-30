"use client";

import { create } from "zustand";
import type { Bilan, Controle, Reponses } from "@/lib/spotify/controle";
import type { StatsAccueil } from "@/lib/stats/accueil";
import type { StatPlateforme } from "@/lib/stats/plateformes";
import { demander } from "@/workers/client";
import type { FichierImporte, Profil } from "@/lib/stockage/types";
import type { Ajout, Avancement, VueFichier } from "@/workers/protocole";

export type Compte =
  /** Session pas encore vérifiée. */
  | { etat: "inconnu" }
  | { etat: "aucun" }
  | { etat: "connecte"; id: string; email: string }
  /** Les stats de la copie locale restent visibles, sans enregistrement possible. */
  | { etat: "indisponible"; id?: string }
  | { etat: "complet" };

export type Preferences = { genres: Record<string, string>; masques: string[]; aReecouter: string[] };
export const SANS_PREFERENCES: Preferences = { genres: {}, masques: [], aReecouter: [] };

type Etat = {
  compte: Compte;
  profil: Profil | null;
  sauvegarde: "aucune" | "en-cours" | "faite" | "echec";
  messageSauvegarde: string | null;
  /** Des écoutes affichées ne sont enregistrées nulle part. */
  nonEnregistre: boolean;
  /** Redirection de connexion en cours : ne pas demander de confirmer le départ. */
  enPartance: boolean;
  /** « Tout remplacer » au lieu de compléter. */
  remplacer: boolean;
  ajout: Ajout | null;
  importes: FichierImporte[];
  /** Fichiers importés avant la connexion, repris avec les stats de l'invité. */
  repris: FichierImporte[];
  /** Plateformes apparues avec le dernier import. */
  nouvelles: string[];
  fichiers: VueFichier[];
  /** Fichiers déposés dont la lecture n'est pas finie. */
  enLecture: string[];
  avancement: Avancement | null;
  erreur: string | null;
  reponses: Reponses;
  controle: Controle | null;
  bilan: Bilan | null;
  plateformes: StatPlateforme[];
  /** Plateformes cochées. */
  choix: string[];
  /** Vrai après « Découvrir mes stats ». */
  choixValide: boolean;
  /** Null tant que le navigateur n'a pas donné le sien. */
  fuseau: string | null;
  accueil: StatsAccueil | null;
  /** Choix faits dans les pages. Gardés dans le compte, perdus à l'actualisation sinon. */
  preferences: Preferences;
  /** Données inventées à l'écran : jamais enregistrées. */
  exemple: boolean;
  montrerExemple: () => Promise<void>;
  quitterExemple: () => Promise<void>;
  ajouter: (f: File[]) => Promise<void>;
  retirer: (cle: string) => Promise<void>;
  repondre: (id: string, valeur: string) => Promise<void>;
  analyser: () => Promise<void>;
  basculer: (plateforme: string, garder: boolean) => void;
  validerChoix: () => void;
  changerFuseau: (f: string) => Promise<void>;
  classerArtiste: (cle: string, style: string | null) => void;
  /** Ajoute ou retire un titre de « ne plus proposer » ou « à réécouter ». */
  marquer: (liste: "masques" | "aReecouter", id: string) => void;
  verifier: () => Promise<void>;
  choisirRemplacer: (r: boolean) => Promise<void>;
  /** Affiche des plateformes venues du compte, avec les choix enregistrés. */
  afficher: (p: StatPlateforme[], choisies?: Record<string, boolean>) => Promise<void>;
};

export const fuseauDuNavigateur = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

export const useEtat = create<Etat>()((set, get) => {
  const fuseau = () => get().fuseau ?? fuseauDuNavigateur();
  const signaler = (e: unknown) =>
    set({ erreur: e instanceof Error ? e.message : "Erreur inconnue", avancement: null, enLecture: [] });

  const demande = () => {
    const connus = get().profil?.imports.fichiers ?? [];
    return {
      reponses: get().reponses,
      fuseau: fuseau(),
      remplacer: get().remplacer,
      deja: { empreintes: connus.map((f) => f.empreinte), noms: connus.map((f) => f.nom) },
    };
  };
  async function controler() {
    set({ controle: await demander("controler", demande()) });
  }

  let calcul = 0;
  async function recalculer() {
    const numero = ++calcul;
    const accueil = await demander("accueil", { plateformes: get().choix, fuseau: fuseau() });
    // Un clic plus récent a déjà lancé un autre calcul : ce résultat est périmé.
    if (numero === calcul) set({ accueil });
  }

  return {
    compte: { etat: "inconnu" },
    profil: null,
    sauvegarde: "aucune",
    messageSauvegarde: null,
    nonEnregistre: false,
    enPartance: false,
    remplacer: false,
    ajout: null,
    importes: [],
    repris: [],
    nouvelles: [],
    fichiers: [],
    enLecture: [],
    avancement: null,
    erreur: null,
    reponses: {},
    controle: null,
    bilan: null,
    plateformes: [],
    choix: [],
    choixValide: false,
    fuseau: null,
    accueil: null,
    preferences: SANS_PREFERENCES,
    exemple: false,

    async montrerExemple() {
      const { FICHIER_EXEMPLE, GENRES_EXEMPLE, creerExemple } = await import("@/data/exemple");
      const fichier = new File([JSON.stringify(creerExemple(Date.now()))], FICHIER_EXEMPLE);
      await get().ajouter([fichier]);
      await get().analyser();
      if (!get().plateformes.length) return;
      set({ exemple: true, nonEnregistre: false, choixValide: true, preferences: { ...SANS_PREFERENCES, genres: GENRES_EXEMPLE } });
    },
    async quitterExemple() {
      await demander("vider", {});
      set({
        exemple: false, fichiers: [], reponses: {}, controle: null, bilan: null, ajout: null, importes: [], nouvelles: [],
        plateformes: [], choix: [], choixValide: false, accueil: null, preferences: SANS_PREFERENCES, nonEnregistre: false,
      });
    },
    async ajouter(f) {
      if (!f.length) return;
      // Les vrais fichiers ne se mélangent jamais à l'exemple.
      if (get().exemple) await get().quitterExemple();
      set((s) => ({ enLecture: [...s.enLecture, ...f.map((x) => x.name)], erreur: null, bilan: null, nonEnregistre: true }));
      try {
        const fichiers = await demander("ajouter", { fichiers: f }, (avancement) => set({ avancement }));
        set({ fichiers, enLecture: [], avancement: null });
        await controler();
      } catch (e) {
        signaler(e);
      }
    },
    async retirer(cle) {
      try {
        set({ fichiers: await demander("retirer", { cle }), bilan: null });
        await controler();
      } catch (e) {
        signaler(e);
      }
    },
    async repondre(id, valeur) {
      set((s) => ({ reponses: { ...s.reponses, [id]: valeur }, bilan: null }));
      await controler().catch(signaler);
    },
    async analyser() {
      set({ erreur: null });
      try {
        const { bilan, plateformes, ajout, importes } = await demander(
          "analyser",
          demande(),
          (avancement) => set({ avancement }),
        );
        // Les choix déjà faits sont repris ; une plateforme jamais vue est cochée.
        const { plateformes: avant, choix } = get();
        const connues = new Set(avant.map((p) => p.nom));
        set((s) => ({
          bilan,
          ajout,
          importes: [...s.repris, ...importes],
          nouvelles: connues.size ? plateformes.map((p) => p.nom).filter((n) => !connues.has(n)) : [],
          nonEnregistre: true,
          sauvegarde: "aucune",
          plateformes,
          choix: plateformes.map((p) => p.nom).filter((n) => !connues.has(n) || choix.includes(n)),
          choixValide: false,
          avancement: null,
        }));
        await recalculer();
      } catch (e) {
        signaler(e);
      }
    },
    basculer(plateforme, garder) {
      set((s) => ({
        choix: s.plateformes.map((p) => p.nom).filter((n) => (n === plateforme ? garder : s.choix.includes(n))),
      }));
      void recalculer().catch(signaler);
    },
    classerArtiste: (cle, style) =>
      set((s) => {
        const genres = { ...s.preferences.genres };
        if (style === null) delete genres[cle];
        else genres[cle] = style;
        return { preferences: { ...s.preferences, genres } };
      }),
    marquer: (liste, id) =>
      set((s) => {
        const avant = s.preferences[liste];
        return { preferences: { ...s.preferences, [liste]: avant.includes(id) ? avant.filter((x) => x !== id) : [...avant, id] } };
      }),
    verifier: () => controler().catch(signaler),
    async choisirRemplacer(remplacer) {
      set({ remplacer, bilan: null });
      await controler().catch(signaler);
    },
    async afficher(plateformes, choisies = {}) {
      const noms = plateformes.map((p) => p.nom);
      const choix = noms.filter((n) => choisies[n] ?? true);
      // Une plateforme jamais vue, ou un choix devenu vide, repasse par l'écran de choix.
      set({ plateformes, choix, choixValide: choix.length > 0 && noms.every((n) => n in choisies) });
      await recalculer();
    },
    validerChoix: () => set({ choixValide: true }),
    async changerFuseau(f) {
      set({ fuseau: f });
      try {
        if (get().fichiers.length) await controler();
        if (!get().plateformes.length) return;
        set({ plateformes: await demander("plateformes", { fuseau: f }) });
        await recalculer();
      } catch (e) {
        signaler(e);
      }
    },
  };
});
