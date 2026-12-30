import { type DBSchema, openDB } from "idb";
import type { Imports, Octets, Profil, Reglages } from "./types";

type Copie = { userId: string; profil: Profil; octets: Octets };
export type Transfert = { octets: Octets; reglages: Reglages; imports: Imports };
interface Base extends DBSchema {
  copie: { key: "copie"; value: Copie };
  transfert: { key: "transfert"; value: Transfert };
}
const NOM = "stats-ecoute";
const ouvrir = () =>
  openDB<Base>(NOM, 1, {
    upgrade(db) {
      db.createObjectStore("copie");
      db.createObjectStore("transfert");
    },
  });

/** Ouvrir une base la crée : en mode invité, on vérifie d'abord qu'elle existe. */
async function siElleExiste<T>(f: (db: Awaited<ReturnType<typeof ouvrir>>) => Promise<T>): Promise<T | undefined> {
  const bases = await indexedDB.databases?.().catch(() => null);
  if (bases && !bases.some((b) => b.name === NOM)) return undefined;
  const db = await ouvrir();
  try {
    return await f(db);
  } finally {
    db.close();
  }
}
async function avec<T>(f: (db: Awaited<ReturnType<typeof ouvrir>>) => Promise<T>): Promise<T> {
  const db = await ouvrir();
  try {
    return await f(db);
  } finally {
    db.close();
  }
}

/** Copie de l'historique enregistré, pour ne rien retélécharger à l'actualisation. */
export const copieLocale = {
  lire: async (userId: string) => {
    const c = await siElleExiste((db) => db.get("copie", "copie"));
    return c?.userId === userId ? c : undefined;
  },
  ecrire: (c: Copie) => avec((db) => db.put("copie", c, "copie")),
};

/** Stats d'un invité, le temps d'aller se connecter. Lues une seule fois, puis effacées. */
export const transfert = {
  garder: (t: Transfert) => avec((db) => db.put("transfert", t, "transfert")),
  reprendre: () =>
    siElleExiste(async (db) => {
      const t = await db.get("transfert", "transfert");
      await db.delete("transfert", "transfert");
      return t;
    }),
};

/** Efface tout ce que le site a écrit sur cet appareil. */
export const toutEffacer = () => siElleExiste(async (db) => {
  await db.clear("copie");
  await db.clear("transfert");
});
