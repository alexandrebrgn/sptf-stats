import type { Stockage } from "./types";

/** Mode invité : rien n'est écrit nulle part. L'historique reste dans le worker jusqu'à l'actualisation. */
export const stockageMemoire: Stockage = {
  durable: false,
  profil: async () => ({ reglages: {}, imports: {}, fichier: null, taille: 0, majLe: "" }),
  lire: async () => null,
  enregistrer: async (octets, attendu, imports) => ({ ...attendu, imports, taille: octets.length }),
  enregistrerReglages: async () => {},
  oublier: async () => {},
};
