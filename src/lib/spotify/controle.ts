import { REGLAGES } from "@/lib/reglages";
import { type Fuseau, anneeDe, jourDe, moisDe, moisEntre } from "./dates";
import { cleEcoute, retirerDoublons } from "./doublons";
import { indicesDeNom, nomDeBase } from "./noms";
import type { Ecoute, FichierLu, FichierValide } from "./types";
import { estValable } from "./valable";

export type ChoixMemeNom = "deux" | "premier" | "second";
export type ChoixTrou = "normal" | "inconnu";
export type Reponses = Record<string, string>;

export type ResumeFichier = { cle: string; nom: string; debut: number; fin: number; ecoutes: number };

export type Question =
  | { type: "meme-nom"; id: string; a: ResumeFichier; b: ResumeFichier }
  | { type: "trou"; id: string; debut: number; fin: number; anneesPresentes: number[]; anneesManquantes: number[] }
  | { type: "melange"; id: string; part: number };

export type Constat =
  | { type: "copie"; nom: string; de: string }
  | { type: "connu"; nom: string }
  | { type: "inclus"; nom: string; de: string }
  | { type: "reunis"; a: string; b: string; communes: number }
  | { type: "nom-manquant"; noms: string[] }
  | { type: "retard"; jours: number };

export type DetailFichier = {
  nom: string;
  lues: number;
  doublons: number;
  invalides: number;
  sansTitre: number;
  courtes: number;
  retenues: number;
};
export type Bilan = Omit<DetailFichier, "nom"> & { fichiers: DetailFichier[]; juste: boolean };

export type Controle = {
  /** Fichiers utilisés pour le calcul, dans l'ordre chronologique. */
  gardes: string[];
  /** Copies et fichiers écartés, avec le nom de celui qui les remplace. */
  ecartes: string[];
  constats: Constat[];
  questions: Question[];
  /** Vrai quand chaque question a une réponse. */
  pret: boolean;
  /** Bornes de l'ensemble, en jours depuis 1970. */
  debut: number;
  fin: number;
  frise: { mois: string; lignes: number }[];
};

export const estLisible = (f: FichierLu): f is FichierValide => f.etat === "valide";

/** Boucle simple : Math.min(...tableau) dépasse la pile au-delà de 100 000 éléments. */
function bornes(ecoutes: readonly Ecoute[]) {
  let debut = Infinity;
  let fin = -Infinity;
  for (const { t } of ecoutes) {
    if (t < debut) debut = t;
    if (t > fin) fin = t;
  }
  return { debut, fin };
}

/** Part des écoutes valables commencées plus de 15 s avant la fin d'une autre. */
export function partSimultanee(ecoutes: readonly Ecoute[]): number {
  const valables = retirerDoublons(ecoutes)
    .gardees.filter(estValable)
    .map((e) => ({ debut: e.t - e.ms / 1000, fin: e.t }))
    .sort((a, b) => a.debut - b.debut);
  let fin = -Infinity;
  let n = 0;
  for (const e of valables) {
    if (e.debut < fin - REGLAGES.melangeMarge) n++;
    if (e.fin > fin) fin = e.fin;
  }
  return valables.length ? n / valables.length : 0;
}

/** Silences d'au moins 60 jours, toutes plateformes et toutes durées confondues. */
export function chercherTrous(ecoutes: readonly Ecoute[]): { debut: number; fin: number }[] {
  const t = Float64Array.from(ecoutes, (e) => e.t).sort();
  const trous: { debut: number; fin: number }[] = [];
  for (let i = 1; i < t.length; i++) {
    if (t[i] - t[i - 1] >= REGLAGES.trouJours * 86_400) trous.push({ debut: t[i - 1], fin: t[i] });
  }
  return trous;
}

const paire = (a: string, b: string) => [a, b].sort().join("+");

/** Ce que le compte sait déjà des imports précédents. */
export type DejaImportes = { empreintes: string[]; noms: string[] };

/** Contrôle les fichiers entre eux. À relancer après chaque ajout, retrait ou réponse. */
export function controler(fichiers: readonly FichierLu[], reponses: Reponses, fuseau: Fuseau, deja?: DejaImportes): Controle | null {
  const infos = fichiers
    .filter(estLisible)
    .map((f) => ({ f, base: nomDeBase(f.nom), cles: new Set(f.ecoutes.map(cleEcoute)), ...bornes(f.ecoutes) }))
    // Ordre stable, quel que soit l'ordre de dépôt. À période égale, le nom sans « (1) » passe devant.
    .sort((x, y) => x.debut - y.debut || x.f.nom.length - y.f.nom.length || x.f.nom.localeCompare(y.f.nom));
  if (!infos.length) return null;

  const constats: Constat[] = [];
  const questions: Question[] = [];
  const ecartes = new Set<string>();

  // 1. Copies exactes, quel que soit le nom.
  const empreintes = new Map<string, string>();
  for (const { f } of infos) {
    if (deja?.empreintes.includes(f.empreinte)) {
      constats.push({ type: "connu", nom: f.nom });
      ecartes.add(f.cle);
      continue;
    }
    const original = empreintes.get(f.empreinte);
    if (original !== undefined) {
      constats.push({ type: "copie", nom: f.nom, de: original });
      ecartes.add(f.cle);
    } else empreintes.set(f.empreinte, f.nom);
  }

  // 2. Fichiers entièrement contenus dans un autre, du plus petit au plus grand.
  const parTaille = infos.filter((x) => !ecartes.has(x.f.cle)).sort((a, b) => a.cles.size - b.cles.size);
  const communes = new Map<string, number>();
  const compter = (x: (typeof infos)[number], y: (typeof infos)[number]) => {
    if (x.debut > y.fin || y.debut > x.fin) return 0;
    const [petit, grand] = x.cles.size <= y.cles.size ? [x, y] : [y, x];
    let n = 0;
    for (const c of petit.cles) if (grand.cles.has(c)) n++;
    return n;
  };
  parTaille.forEach((x, i) => {
    for (const y of parTaille.slice(i + 1)) {
      const n = compter(x, y);
      communes.set(paire(x.f.cle, y.f.cle), n);
      if (n === x.cles.size && !ecartes.has(x.f.cle)) {
        constats.push({ type: "inclus", nom: x.f.nom, de: y.f.nom });
        ecartes.add(x.f.cle);
      }
    }
  });

  // 3. Même nom ou écoutes en commun.
  const restants = infos.filter((x) => !ecartes.has(x.f.cle));
  const resumer = (x: (typeof infos)[number]): ResumeFichier => ({
    cle: x.f.cle,
    nom: x.f.nom,
    debut: fuseau.jour(x.debut),
    fin: fuseau.jour(x.fin),
    ecoutes: x.f.ecoutes.length,
  });
  restants.forEach((x, i) => {
    for (const y of restants.slice(i + 1)) {
      const n = communes.get(paire(x.f.cle, y.f.cle)) ?? 0;
      if (n) constats.push({ type: "reunis", a: x.f.nom, b: y.f.nom, communes: n });
      else if (x.base.toLowerCase() === y.base.toLowerCase()) {
        const id = `meme-nom:${paire(x.f.cle, y.f.cle)}`;
        questions.push({ type: "meme-nom", id, a: resumer(x), b: resumer(y) });
        if (reponses[id] === "premier") ecartes.add(y.f.cle);
        if (reponses[id] === "second") ecartes.add(x.f.cle);
      }
    }
  });

  const gardes = infos.filter((x) => !ecartes.has(x.f.cle));
  if (!gardes.length) return null;
  const ecoutes = gardes.flatMap((x) => x.f.ecoutes);
  const { debut, fin } = bornes(ecoutes);

  // 4. Oublis.
  const annees = new Set<number>();
  const parMois = new Map<string, number>();
  const moisDuJour = new Map<number, string>();
  for (const e of ecoutes) {
    const j = fuseau.jour(e.t);
    let m = moisDuJour.get(j);
    if (m === undefined) {
      moisDuJour.set(j, (m = moisDe(j)));
      annees.add(anneeDe(j));
    }
    parMois.set(m, (parMois.get(m) ?? 0) + 1);
  }
  const anneesPresentes = [...annees].sort();
  for (const trou of chercherTrous(ecoutes)) {
    const [d, f] = [fuseau.jour(trou.debut), fuseau.jour(trou.fin)];
    const anneesManquantes: number[] = [];
    for (let a = anneeDe(d); a <= anneeDe(f); a++) if (d < jourDe(a) && f >= jourDe(a + 1)) anneesManquantes.push(a);
    questions.push({ type: "trou", id: `trou:${trou.debut}-${trou.fin}`, debut: d, fin: f, anneesPresentes, anneesManquantes });
  }
  const manquants = indicesDeNom([...gardes.map((x) => x.f.nom), ...(deja?.noms ?? [])]);
  if (manquants.length) constats.push({ type: "nom-manquant", noms: manquants });
  const dates = gardes.flatMap((x) => x.f.modifieLe ?? []);
  if (dates.length) {
    const jours = Math.floor((Math.max(...dates) / 1000 - fin) / 86_400);
    if (jours >= REGLAGES.retardJours) constats.push({ type: "retard", jours });
  }

  // 5. Mélange de deux personnes.
  const part = partSimultanee(ecoutes);
  if (part >= REGLAGES.melangeMax) questions.push({ type: "melange", id: `melange:${gardes.length}:${ecoutes.length}`, part });

  const [premier, dernier] = [fuseau.jour(debut), fuseau.jour(fin)];
  return {
    gardes: gardes.map((x) => x.f.cle),
    ecartes: [...ecartes],
    constats,
    questions,
    pret: questions.every((q) => q.id in reponses),
    debut: premier,
    fin: dernier,
    frise: moisEntre(premier, dernier).map((mois) => ({ mois, lignes: parMois.get(mois) ?? 0 })),
  };
}

/** Réunit les fichiers gardés. Le filet de sécurité retire les doublons quelles que soient les réponses. */
export function reunir(fichiers: readonly FichierLu[], gardes: readonly string[]): { ecoutes: Ecoute[]; bilan: Bilan } {
  const parCle = new Map(fichiers.map((f) => [f.cle, f]));
  const vues = new Set<string>();
  const ecoutes: Ecoute[] = [];
  const details: DetailFichier[] = [];
  for (const cle of gardes) {
    const f = parCle.get(cle);
    if (!f || !estLisible(f)) continue;
    const d = { nom: f.nom, lues: f.lues, doublons: 0, invalides: f.invalides, sansTitre: 0, courtes: 0, retenues: 0 };
    for (const e of f.ecoutes) {
      const c = cleEcoute(e);
      if (vues.has(c)) {
        d.doublons++;
        continue;
      }
      vues.add(c);
      ecoutes.push(e);
      if (e.titre === null) d.sansTitre++;
      else if (estValable(e)) d.retenues++;
      else d.courtes++;
    }
    details.push(d);
  }
  const somme = (k: Exclude<keyof DetailFichier, "nom">) => details.reduce((s, d) => s + d[k], 0);
  const total = {
    lues: somme("lues"),
    doublons: somme("doublons"),
    invalides: somme("invalides"),
    sansTitre: somme("sansTitre"),
    courtes: somme("courtes"),
    retenues: somme("retenues"),
  };
  const juste = total.lues === total.doublons + total.invalides + total.sansTitre + total.courtes + total.retenues;
  return { ecoutes, bilan: { ...total, fichiers: details, juste } };
}
