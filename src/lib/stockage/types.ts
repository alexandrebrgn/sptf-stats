export type FichierImporte = { nom: string; empreinte: string; debut: number; fin: number; lignes: number; ajouteLe: string };

export type Reglages = {
  /** Choix par plateforme. Une plateforme absente n'a encore jamais été vue. */
  plateformes?: Record<string, boolean>;
  fuseau?: string;
  /** Style corrigé, par clé d'artiste. */
  genres?: Record<string, string>;
  /** Page Redécouverte : identifiants des titres. */
  masques?: string[];
  aReecouter?: string[];
};
export type Imports = { fichiers?: FichierImporte[]; /** Trous confirmés comme normaux. */ trous?: string[] };

export type Profil = {
  reglages: Reglages;
  imports: Imports;
  /** Fichier en vigueur, ou null si rien n'est enregistré. */
  fichier: string | null;
  taille: number;
  majLe: string;
};

export type Octets = Uint8Array<ArrayBuffer>;

/** Où vivent les données. Les pages ne savent pas laquelle des deux versions est utilisée. */
export interface Stockage {
  readonly durable: boolean;
  profil(): Promise<Profil>;
  lire(p: Profil): Promise<Octets | null>;
  /** Remplace l'historique, sauf s'il a changé depuis `attendu` : lève alors `Conflit`. */
  enregistrer(octets: Octets, attendu: Profil, imports: Imports): Promise<Profil>;
  enregistrerReglages(r: Reglages): Promise<void>;
  oublier(): Promise<void>;
}

export class Conflit extends Error {
  constructor() {
    super("L’historique a changé dans un autre onglet");
  }
}
export class ComptesIndisponibles extends Error {
  constructor() {
    super("Les comptes sont momentanément indisponibles");
  }
}
export class SiteComplet extends Error {
  constructor() {
    super("Le nombre maximal de comptes est atteint");
  }
}
