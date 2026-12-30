"use client";

import { create } from "zustand";
import type { Bilan, Controle, Reponses } from "@/lib/spotify/controle";
import type { StatsAccueil } from "@/lib/stats/accueil";
import type { StatPlateforme } from "@/lib/stats/plateformes";
import { demander } from "@/workers/client";
import type { Avancement, VueFichier } from "@/workers/protocole";

type Etat = {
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
  ajouter: (f: File[]) => Promise<void>;
  retirer: (cle: string) => Promise<void>;
  repondre: (id: string, valeur: string) => Promise<void>;
  analyser: () => Promise<void>;
  basculer: (plateforme: string, garder: boolean) => void;
  validerChoix: () => void;
  changerFuseau: (f: string) => Promise<void>;
};

export const fuseauDuNavigateur = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

export const useEtat = create<Etat>()((set, get) => {
  const fuseau = () => get().fuseau ?? fuseauDuNavigateur();
  const signaler = (e: unknown) =>
    set({ erreur: e instanceof Error ? e.message : "Erreur inconnue", avancement: null, enLecture: [] });

  async function controler() {
    set({ controle: await demander("controler", { reponses: get().reponses, fuseau: fuseau() }) });
  }

  let calcul = 0;
  async function recalculer() {
    const numero = ++calcul;
    const accueil = await demander("accueil", { plateformes: get().choix, fuseau: fuseau() });
    // Un clic plus récent a déjà lancé un autre calcul : ce résultat est périmé.
    if (numero === calcul) set({ accueil });
  }

  return {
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

    async ajouter(f) {
      if (!f.length) return;
      set((s) => ({ enLecture: [...s.enLecture, ...f.map((x) => x.name)], erreur: null, bilan: null }));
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
        const { bilan, plateformes } = await demander(
          "analyser",
          { reponses: get().reponses, fuseau: fuseau() },
          (avancement) => set({ avancement }),
        );
        // Les choix déjà faits sont repris ; une plateforme jamais vue est cochée.
        const { plateformes: avant, choix } = get();
        const connues = new Set(avant.map((p) => p.nom));
        set({
          bilan,
          plateformes,
          choix: plateformes.map((p) => p.nom).filter((n) => !connues.has(n) || choix.includes(n)),
          choixValide: false,
        });
        await recalculer();
        set({ avancement: null });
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
