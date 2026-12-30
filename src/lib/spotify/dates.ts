const JOUR = 86_400;
const QUART = 900;

/** Décalage du fuseau en secondes, changements d'heure compris. Mis en cache : Intl est lent. */
export function creerFuseau(fuseau: string) {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: fuseau,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  });
  const calculer = (t: number) => {
    const p: Record<string, number> = {};
    for (const { type, value } of format.formatToParts(t * 1000)) p[type] = Number(value);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) / 1000 - t;
  };
  const quarts = new Map<number, number>();
  const auQuart = (q: number) => {
    let d = quarts.get(q);
    if (d === undefined) quarts.set(q, (d = calculer(q * QUART)));
    return d;
  };
  /** Décalage de la journée UTC s'il est constant, sinon null. */
  const jours = new Map<number, number | null>();
  const decalage = (t: number) => {
    const j = Math.floor(t / JOUR);
    let d = jours.get(j);
    if (d === undefined) {
      const debut = auQuart((j * JOUR) / QUART);
      jours.set(j, (d = debut === auQuart(((j + 1) * JOUR) / QUART) ? debut : null));
    }
    return d ?? auQuart(Math.floor(t / QUART));
  };
  return {
    /** Nombre de jours depuis le 1er janvier 1970, dans le fuseau. */
    jour: (t: number) => Math.floor((t + decalage(t)) / JOUR),
    heure: (t: number) => Math.floor((((t + decalage(t)) % JOUR) + JOUR) % JOUR / 3600),
  };
}

export type Fuseau = ReturnType<typeof creerFuseau>;

export const versDate = (jour: number) => new Date(jour * JOUR * 1000);
export const jourDe = (annee: number, mois = 0, j = 1) => Date.UTC(annee, mois, j) / 1000 / JOUR;
export const anneeDe = (jour: number) => versDate(jour).getUTCFullYear();
/** Mois au format AAAA-MM. */
export const moisDe = (jour: number) => versDate(jour).toISOString().slice(0, 7);
export const joursDansMois = (mois: string) => {
  const [a, m] = mois.split("-").map(Number);
  return new Date(Date.UTC(a, m, 0)).getUTCDate();
};

/** Tous les mois entre deux jours, bornes comprises, mois vides inclus. */
export function moisEntre(debut: number, fin: number): string[] {
  const liste: string[] = [];
  const d = versDate(debut);
  d.setUTCDate(1);
  const dernier = moisDe(fin);
  for (;;) {
    const m = d.toISOString().slice(0, 7);
    liste.push(m);
    if (m >= dernier) return liste;
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
}
