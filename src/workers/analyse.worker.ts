import { construireHistorique, type Historique } from "@/lib/historique/historique";
import { REGLAGES } from "@/lib/reglages";
import { ouvrirArchive } from "@/lib/spotify/archive";
import { compresser, decompresser } from "@/lib/historique/format";
import { controler, reunir } from "@/lib/spotify/controle";
import { creerFuseau, type Fuseau } from "@/lib/spotify/dates";
import { cleEcoute, retirerDoublons } from "@/lib/spotify/doublons";
import { estJson, estVideo, estZip, lireContenu } from "@/lib/spotify/lire";
import type { Ecoute, FichierLu, FichierValide, Raison } from "@/lib/spotify/types";
import { estValable } from "@/lib/spotify/valable";
import type { FichierImporte } from "@/lib/stockage/types";
import { calculerEvolution, comparerArtistes } from "@/lib/stats/evolution";
import { calculerFiche } from "@/lib/stats/fiche";
import { calculerGenres, detaillerGenre } from "@/lib/stats/genres";
import { calculerMoments } from "@/lib/stats/moments";
import { redecouvrir } from "@/lib/stats/redecouverte";
import { calculerTop } from "@/lib/stats/tops";
import { calculerAccueil } from "@/lib/stats/accueil";
import { listerPlateformes } from "@/lib/stats/plateformes";
import type { Action, Ajout, Avancement, Demandes, Reponse, Requete, VueFichier } from "./protocole";

/** Tout l'historique vit ici, en mémoire : rien n'est écrit ni envoyé. */
let fichiers: FichierLu[] = [];
let historique: Historique | null = null;
/** Écoutes derrière `historique`, avec les textes d'origine : c'est ce qu'on enregistre. */
let courantes: Ecoute[] = [];
/** Historique du compte, vu comme un fichier : il passe par les mêmes contrôles que les autres. */
let enregistre: FichierValide | null = null;
let compteur = 0;

const INTERNE = "interne:";
const enFichier = (nom: string, ecoutes: Ecoute[]): FichierValide => ({
  cle: `${INTERNE}${nom}`,
  nom,
  modifieLe: null,
  empreinte: `${INTERNE}${nom}`,
  etat: "valide",
  ecoutes,
  lues: ecoutes.length,
  invalides: 0,
  datesImpossibles: 0,
});
const enregistreDepuis = (e: Ecoute[]) => (e.length ? enFichier("Ton historique enregistré", e) : null);
const tous = (remplacer: boolean) => (enregistre && !remplacer ? [enregistre, ...fichiers] : fichiers);

function installer(ecoutes: Ecoute[]) {
  historique = construireHistorique(ecoutes);
  courantes = ecoutes;
}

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
  async controler({ reponses, fuseau, deja, remplacer }) {
    // Sans nouveau fichier, il n'y a rien à vérifier.
    if (!fichiers.some((f) => f.etat === "valide")) return null;
    return controler(tous(remplacer), reponses, fuseauDe(fuseau), remplacer ? undefined : deja);
  },
  async analyser({ reponses, fuseau, deja, remplacer }, avancer) {
    avancer({ etape: "nettoyage", part: 0 });
    const controle = controler(tous(remplacer), reponses, fuseauDe(fuseau), remplacer ? undefined : deja);
    if (!controle?.pret) throw new Error("Le contrôle des fichiers n'est pas terminé");
    const { ecoutes, bilan } = reunir(tous(remplacer), controle.gardes);
    if (!bilan.juste) throw new Error("Le total des lignes ne correspond pas");
    const zone = fuseauDe(fuseau);
    let ajout: Ajout | null = null;
    if (enregistre) {
      const connues = new Set(enregistre.ecoutes.map(cleEcoute));
      const avant = enregistre.ecoutes.filter(estValable).length;
      ajout = { avant, apres: bilan.retenues, nouvelles: 0, debut: Infinity, fin: -Infinity };
      for (const e of ecoutes) {
        if (!estValable(e) || connues.has(cleEcoute(e))) continue;
        ajout.nouvelles++;
        ajout.debut = Math.min(ajout.debut, e.t);
        ajout.fin = Math.max(ajout.fin, e.t);
      }
      // Un ajout ne supprime jamais d'écoutes.
      if (!remplacer && ajout.apres !== avant + ajout.nouvelles) throw new Error("Des écoutes enregistrées manqueraient");
      if (ajout.nouvelles) Object.assign(ajout, { debut: zone.jour(ajout.debut), fin: zone.jour(ajout.fin) });
    }
    avancer({ etape: "calcul", part: 0.4 });
    installer(ecoutes);
    avancer({ etape: "calcul", part: 0.9 });
    const ajouteLe = new Date().toISOString();
    const importes: FichierImporte[] = fichiers.flatMap((f) => {
      if (f.etat !== "valide" || !controle.gardes.includes(f.cle) || f.cle.startsWith(INTERNE)) return [];
      let [debut, fin] = [Infinity, -Infinity];
      for (const { t } of f.ecoutes) [debut, fin] = [Math.min(debut, t), Math.max(fin, t)];
      return [{ nom: f.nom, empreinte: f.empreinte, debut, fin, lignes: f.lues, ajouteLe }];
    });
    return { bilan, plateformes: listerPlateformes(exiger(), zone), ajout, importes };
  },
  async charger({ octets, fuseau }) {
    const ecoutes = await decompresser(octets);
    enregistre = enregistreDepuis(ecoutes);
    installer(ecoutes);
    return listerPlateformes(exiger(), fuseauDe(fuseau));
  },
  async recevoir({ octets }) {
    const ecoutes = await decompresser(octets);
    const recu = enFichier("Tes stats avant la connexion", ecoutes);
    fichiers = [...fichiers.filter((f) => f.cle !== recu.cle), recu];
    return fichiers.map(vue);
  },
  async exporter() {
    exiger();
    return compresser(courantes);
  },
  async reunir({ octets, fuseau }) {
    const distantes = await decompresser(octets);
    enregistre = enregistreDepuis(distantes);
    installer(retirerDoublons([...distantes, ...courantes]).gardees);
    return listerPlateformes(exiger(), fuseauDe(fuseau));
  },
  async valider() {
    enregistre = enregistreDepuis(courantes.filter((e) => e.titre !== null));
    fichiers = [];
    return null;
  },
  async vider() {
    fichiers = [];
    courantes = [];
    enregistre = null;
    historique = null;
    return null;
  },
  async plateformes({ fuseau }) {
    return listerPlateformes(exiger(), fuseauDe(fuseau));
  },
  async accueil({ plateformes, fuseau }) {
    return calculerAccueil(exiger(), plateformes, fuseauDe(fuseau));
  },
  async top({ plateformes, fuseau, ...demande }) {
    return calculerTop(exiger(), plateformes, fuseauDe(fuseau), demande);
  },
  async fiche({ plateformes, fuseau, genre, reference }) {
    return calculerFiche(exiger(), plateformes, fuseauDe(fuseau), genre, reference);
  },
  async redecouverte({ plateformes, fuseau, niveau }) {
    return redecouvrir(exiger(), plateformes, fuseauDe(fuseau), niveau);
  },
  async evolution({ plateformes, fuseau }) {
    return calculerEvolution(exiger(), plateformes, fuseauDe(fuseau));
  },
  async comparaison({ plateformes, fuseau, artistes }) {
    return comparerArtistes(exiger(), plateformes, fuseauDe(fuseau), artistes);
  },
  async genres({ plateformes, corrections }) {
    return calculerGenres(exiger(), plateformes, corrections);
  },
  async genre({ plateformes, fuseau, corrections, nom, page }) {
    return detaillerGenre(exiger(), plateformes, fuseauDe(fuseau), corrections, nom, page);
  },
  async moments({ plateformes, fuseau }) {
    return calculerMoments(exiger(), plateformes, fuseauDe(fuseau));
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
