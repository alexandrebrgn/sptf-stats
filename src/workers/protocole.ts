import type { Bilan, Controle, Reponses } from "@/lib/spotify/controle";
import type { Raison } from "@/lib/spotify/types";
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

export type Demandes = {
  ajouter: { entree: { fichiers: File[] }; sortie: VueFichier[] };
  retirer: { entree: { cle: string }; sortie: VueFichier[] };
  controler: { entree: { reponses: Reponses; fuseau: string }; sortie: Controle | null };
  analyser: { entree: { reponses: Reponses; fuseau: string }; sortie: { bilan: Bilan; plateformes: StatPlateforme[] } };
  plateformes: { entree: { fuseau: string }; sortie: StatPlateforme[] };
  accueil: { entree: { plateformes: string[]; fuseau: string }; sortie: StatsAccueil | null };
};
export type Action = keyof Demandes;

export type Avancement = { etape: "lecture" | "nettoyage" | "calcul"; part: number };
export type Requete = { [A in Action]: { id: number; action: A; entree: Demandes[A]["entree"] } }[Action];
export type Reponse =
  | { id: number; avancement: Avancement }
  | { id: number; sortie: unknown }
  | { id: number; erreur: string };
