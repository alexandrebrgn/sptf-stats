/** Tous les seuils ajustables du site, au même endroit. */
export const REGLAGES = {
  /** Durée minimale d'une écoute valable, en ms. */
  ecouteMinMs: 30_000,
  /** Aucune écoute n'est possible avant 2006, année de création du service. */
  dateMin: Date.UTC(2006, 0, 1) / 1000,
  /** Tolérance sur l'horloge de l'ordinateur, en secondes. */
  margeFutur: 2 * 86_400,
  /** Un silence de cette durée fait penser à un fichier oublié, en jours. */
  trouJours: 60,
  /** Dernière écoute plus ancienne que les fichiers, en jours : simple remarque. */
  retardJours: 60,
  /** Part d'écoutes simultanées à partir de laquelle on soupçonne deux comptes. */
  melangeMax: 0.04,
  /** Chevauchement toléré entre deux écoutes, en secondes. */
  melangeMarge: 15,
  /** Limites contre les archives piégées, en octets. */
  fichierMaxOctets: 100 * 1024 ** 2,
  archiveMaxOctets: 1024 ** 3,
  archiveMaxFichiers: 500,
} as const;
