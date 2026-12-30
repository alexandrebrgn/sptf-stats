/** Une ligne d'historique dans le format commun. L'adresse IP n'y figure jamais. */
export type Ecoute = {
  /** Fin de l'écoute, en secondes UTC. */
  t: number;
  ms: number;
  /** Identifiant du titre, vide pour un podcast. */
  id: string;
  titre: string | null;
  artiste: string;
  album: string;
  plateforme: string;
  pays: string;
};

export type Raison =
  | "illisible"
  | "vide"
  | "court"
  | "video"
  | "autre"
  | "trop-gros"
  | "archive-imbriquee"
  | "sans-ligne-valable";

export type FichierLu = {
  /** Identifiant interne, unique pour chaque dépôt. */
  cle: string;
  nom: string;
  /** Date du fichier, en ms, ou null si inconnue. */
  modifieLe: number | null;
  empreinte: string;
} & (
  | {
      etat: "valide";
      ecoutes: Ecoute[];
      /** Lignes présentes dans le fichier, invalides comprises. */
      lues: number;
      invalides: number;
      /** Partie des invalides dont la date est impossible. */
      datesImpossibles: number;
    }
  | { etat: "ignore" | "refuse"; raison: Raison }
);

export type FichierValide = Extract<FichierLu, { etat: "valide" }>;
