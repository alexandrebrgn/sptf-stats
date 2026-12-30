import { construireHistorique, type Historique } from "@/lib/historique/historique";
import { REGLAGES } from "@/lib/reglages";
import { ouvrirArchive } from "@/lib/spotify/archive";
import { controler, reunir } from "@/lib/spotify/controle";
import { creerFuseau, type Fuseau } from "@/lib/spotify/dates";
import { estJson, estVideo, estZip, lireContenu } from "@/lib/spotify/lire";
import type { FichierLu, Raison } from "@/lib/spotify/types";
import { calculerAccueil } from "@/lib/stats/accueil";
import { listerPlateformes } from "@/lib/stats/plateformes";
import type { Action, Avancement, Demandes, Reponse, Requete, VueFichier } from "./protocole";

/** Tout l'historique vit ici, en mémoire : rien n'est écrit ni envoyé. */
let fichiers: FichierLu[] = [];
let historique: Historique | null = null;
let compteur = 0;

const fuseaux = new Map<string, Fuseau>();
const fuseauDe = (nom: string) => {
  let f = fuseaux.get(nom);
  if (!f) fuseaux.set(nom, (f = creerFuseau(nom)));
  return f;
};

const vue = (f: FichierLu): VueFichier =>
  f.etat === "valide"
    ? { cle: f.cle, nom: f.nom, etat: f.etat, lues: f.lues, invalides: f.invalides, datesImpossibles: f.datesImpossibles }
    : { cle: f.cle, nom: f.nom, etat: f.etat, raison: f.raison };

async function empreinteDe(octets: Uint8Array<ArrayBuffer>, cle: string) {
  // Sans HTTPS, crypto.subtle n'existe pas : la comparaison des écoutes repère alors les copies.
  if (!globalThis.crypto?.subtle) return cle;
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", octets));
  return Array.from(h, (o) => o.toString(16).padStart(2, "0")).join("");
}

async function lireOctets(nom: string, octets: Uint8Array, modifieLe: number | null) {
  const cle = `f${compteur++}`;
  const copie = octets as Uint8Array<ArrayBuffer>;
  const empreinte = await empreinteDe(copie, cle);
  const lecture = lireContenu(nom, new TextDecoder().decode(copie), Date.now() / 1000);
  fichiers.push({ ...lecture, cle, nom, modifieLe, empreinte });
}

const ecarter = (nom: string, etat: "ignore" | "refuse", raison: Raison) =>
  fichiers.push({ cle: `f${compteur++}`, nom, modifieLe: null, empreinte: "", etat, raison });

async function lireFichier(f: File) {
  if (estZip(f.name)) {
    if (f.size > REGLAGES.archiveMaxOctets) return ecarter(f.name, "refuse", "trop-gros");
    const entrees = ouvrirArchive(new Uint8Array(await f.arrayBuffer()));
    if (!entrees) return ecarter(f.name, "refuse", "illisible");
    if (!entrees.length) return ecarter(f.name, "ignore", "vide");
    for (const e of entrees) {
      const nom = e.nom.split("/").pop()!;
      if ("octets" in e) await lireOctets(nom, e.octets, f.lastModified);
      else ecarter(nom, e.etat, e.raison);
    }
    return;
  }
  if (!estJson(f.name)) return ecarter(f.name, "ignore", "autre");
  if (estVideo(f.name)) return ecarter(f.name, "ignore", "video");
  if (f.size > REGLAGES.fichierMaxOctets) return ecarter(f.name, "refuse", "trop-gros");
  await lireOctets(f.name, new Uint8Array(await f.arrayBuffer()), f.lastModified);
}

const exiger = () => {
  if (!historique) throw new Error("Aucun historique analysé");
  return historique;
};

const actions: {
  [A in Action]: (e: Demandes[A]["entree"], avancer: (a: Avancement) => void) => Promise<Demandes[A]["sortie"]>;
} = {
  async ajouter({ fichiers: nouveaux }, avancer) {
    const total = nouveaux.reduce((s, f) => s + f.size, 0) || 1;
    let lu = 0;
    avancer({ etape: "lecture", part: 0 });
    for (const f of nouveaux) {
      try {
        await lireFichier(f);
      } catch {
        // Un fichier illisible ne bloque pas les autres.
        ecarter(f.name, "refuse", "illisible");
      }
      lu += f.size;
      avancer({ etape: "lecture", part: lu / total });
    }
    return fichiers.map(vue);
  },
  async retirer({ cle }) {
    fichiers = fichiers.filter((f) => f.cle !== cle);
    return fichiers.map(vue);
  },
  async controler({ reponses, fuseau }) {
    return controler(fichiers, reponses, fuseauDe(fuseau));
  },
  async analyser({ reponses, fuseau }, avancer) {
    avancer({ etape: "nettoyage", part: 0 });
    const controle = controler(fichiers, reponses, fuseauDe(fuseau));
    if (!controle?.pret) throw new Error("Le contrôle des fichiers n'est pas terminé");
    const { ecoutes, bilan } = reunir(fichiers, controle.gardes);
    if (!bilan.juste) throw new Error("Le total des lignes ne correspond pas");
    avancer({ etape: "calcul", part: 0.4 });
    const nouveau = construireHistorique(ecoutes);
    avancer({ etape: "calcul", part: 0.9 });
    const plateformes = listerPlateformes(nouveau, fuseauDe(fuseau));
    historique = nouveau;
    return { bilan, plateformes };
  },
  async plateformes({ fuseau }) {
    return listerPlateformes(exiger(), fuseauDe(fuseau));
  },
  async accueil({ plateformes, fuseau }) {
    return calculerAccueil(exiger(), plateformes, fuseauDe(fuseau));
  },
};

// Une demande à la fois : un retrait ne doit pas passer au milieu d'une lecture.
let file: Promise<void> = Promise.resolve();
addEventListener("message", ({ data }: MessageEvent<Requete>) => {
  const { id, action, entree } = data;
  const envoyer = (r: Reponse) => postMessage(r);
  const lancer = actions[action] as (e: unknown, avancer: (a: Avancement) => void) => Promise<unknown>;
  file = file.then(async () => {
    try {
      envoyer({ id, sortie: await lancer(entree, (avancement) => envoyer({ id, avancement })) });
    } catch (e) {
      envoyer({ id, erreur: e instanceof Error ? e.message : "Erreur inconnue" });
    }
  });
});
