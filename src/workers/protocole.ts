import type { Bilan, Controle, DejaImportes, Reponses } from "@/lib/spotify/controle";
import type { Raison } from "@/lib/spotify/types";
import type { FichierImporte, Octets } from "@/lib/stockage/types";
import type { Evolution, Serie } from "@/lib/stats/evolution";
import type { Fiche } from "@/lib/stats/fiche";
import type { DetailGenre, Genres } from "@/lib/stats/genres";
import type { Corrections } from "@/lib/stats/styles";
import type { Moments } from "@/lib/stats/moments";
import type { Niveau, Redecouverte } from "@/lib/stats/redecouverte";
import type { DemandeTop, Top } from "@/lib/stats/tops";
import type { Genre } from "@/lib/stats/classement";
import type { StatsAccueil } from "@/lib/stats/accueil";
import type { StatPlateforme } from "@/lib/stats/plateformes";

/** Ce que la page sait d'un fichier. Les écoutes restent dans le worker. */
export type VueFichier = {
  cle: string;
  nom: string;
  etat: "valide" | "ignore" | "refuse";
  raison?: Raison;
  lues?: number;
  invalides?: number;
  datesImpossibles?: number;
};

/** Ce qu'un import change par rapport à l'historique enregistré. */
export type Ajout = { avant: number; apres: number; nouvelles: number; debut: number; fin: number };
type Controler = { reponses: Reponses; fuseau: string; deja: DejaImportes; /** « Tout remplacer » : ignorer l'historique enregistré. */ remplacer: boolean };

/** Commun à tous les calculs de pages. */
export type Filtre = { plateformes: string[]; fuseau: string };

export type Demandes = {
  ajouter: { entree: { fichiers: File[] }; sortie: VueFichier[] };
  retirer: { entree: { cle: string }; sortie: VueFichier[] };
  controler: { entree: Controler; sortie: Controle | null };
  analyser: {
    entree: Controler;
    sortie: { bilan: Bilan; plateformes: StatPlateforme[]; ajout: Ajout | null; importes: FichierImporte[] };
  };
  /** Charge l'historique enregistré dans le compte. */
  charger: { entree: { octets: Octets; fuseau: string }; sortie: StatPlateforme[] };
  /** Reprend les stats d'un invité qui vient de se connecter, comme si c'était un fichier. */
  recevoir: { entree: { octets: Octets }; sortie: VueFichier[] };
  exporter: { entree: Record<never, never>; sortie: Octets };
  /** Réunit avec une version enregistrée entre-temps dans un autre onglet. */
  reunir: { entree: { octets: Octets; fuseau: string }; sortie: StatPlateforme[] };
  /** L'historique affiché vient d'être enregistré. */
  valider: { entree: Record<never, never>; sortie: null };
  vider: { entree: Record<never, never>; sortie: null };
  plateformes: { entree: { fuseau: string }; sortie: StatPlateforme[] };
  accueil: { entree: Filtre; sortie: StatsAccueil | null };
  top: { entree: Filtre & DemandeTop; sortie: Top };
  fiche: { entree: Filtre & { genre: Genre; reference: string }; sortie: Fiche | null };
  redecouverte: { entree: Filtre & { niveau: Niveau }; sortie: Redecouverte };
  evolution: { entree: Filtre; sortie: Evolution };
  comparaison: { entree: Filtre & { artistes: string[] }; sortie: Serie[] };
  genres: { entree: Filtre & { corrections: Corrections }; sortie: Genres };
  genre: { entree: Filtre & { corrections: Corrections; nom: string; page: number }; sortie: DetailGenre | null };
  moments: { entree: Filtre; sortie: Moments | null };
};
export type Action = keyof Demandes;

export type Avancement = { etape: "lecture" | "nettoyage" | "calcul"; part: number };
export type Requete = { [A in Action]: { id: number; action: A; entree: Demandes[A]["entree"] } }[Action];
export type Reponse =
  | { id: number; avancement: Avancement }
  | { id: number; sortie: unknown }
  | { id: number; erreur: string };
