import type { Bilan, Controle, DejaImportes, Reponses } from "@/lib/spotify/controle";
import type { Raison } from "@/lib/spotify/types";
import type { FichierImporte, Octets } from "@/lib/stockage/types";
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
  accueil: { entree: { plateformes: string[]; fuseau: string }; sortie: StatsAccueil | null };
};
export type Action = keyof Demandes;

export type Avancement = { etape: "lecture" | "nettoyage" | "calcul"; part: number };
export type Requete = { [A in Action]: { id: number; action: A; entree: Demandes[A]["entree"] } }[Action];
export type Reponse =
  | { id: number; avancement: Avancement }
  | { id: number; sortie: unknown }
  | { id: number; erreur: string };
