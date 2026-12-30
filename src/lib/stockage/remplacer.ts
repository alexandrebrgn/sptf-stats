import { Conflit, type Imports, type Octets, type Profil } from "./types";

/** Opérations élémentaires du serveur. Séparées pour tester les coupures réseau. */
export interface Distant {
  lister(): Promise<string[]>;
  envoyer(chemin: string, octets: Octets): Promise<void>;
  telecharger(chemin: string): Promise<Octets>;
  supprimer(chemins: string[]): Promise<void>;
  /** Null si l'historique a changé depuis `attendu`. */
  publier(chemin: string, attendu: string, imports: Imports): Promise<string | null>;
}

const identiques = (a: Octets, b: Octets) => a.length === b.length && a.every((o, i) => o === b[i]);

/**
 * L'ancien fichier reste en vigueur jusqu'à ce que le nouveau soit envoyé ET relu.
 * Une coupure à n'importe quel moment laisse donc un historique complet.
 */
export async function remplacer(d: Distant, octets: Octets, attendu: Profil, imports: Imports, nouveau: string): Promise<Profil> {
  // Restes d'un envoi interrompu. Le serveur refuse de toute façon de supprimer le fichier en vigueur.
  const restes = (await d.lister()).filter((c) => c !== attendu.fichier);
  if (restes.length) await d.supprimer(restes);
  await d.envoyer(nouveau, octets);
  if (!identiques(await d.telecharger(nouveau), octets)) throw new Error("Le fichier envoyé est abîmé");
  const majLe = await d.publier(nouveau, attendu.majLe, imports);
  if (majLe === null) {
    await d.supprimer([nouveau]).catch(() => {});
    throw new Conflit();
  }
  // Le remplacement est fait : un échec ici sera rattrapé au prochain envoi.
  if (attendu.fichier) await d.supprimer([attendu.fichier]).catch(() => {});
  return { ...attendu, imports, fichier: nouveau, taille: octets.length, majLe };
}
