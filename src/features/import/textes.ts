import { date, n, pluriel } from "@/lib/format";
import type { Constat } from "@/lib/spotify/controle";
import type { VueFichier } from "@/workers/protocole";

export function texteFichier(f: VueFichier): string {
  switch (f.raison) {
    case undefined: {
      const ecartees = f.invalides ? `, ${pluriel(f.invalides, "ligne illisible écartée", "lignes illisibles écartées")}` : "";
      const dates = f.datesImpossibles ? ` (dont ${n(f.datesImpossibles)} avec une date impossible)` : "";
      return `${pluriel(f.lues ?? 0, "ligne")}${ecartees}${dates}`;
    }
    case "illisible":
      return "Fichier abîmé ou incomplet. Télécharge-le à nouveau, puis redépose-le.";
    case "vide":
      return "Fichier vide.";
    case "court":
      return "C’est l’export court, limité à un an. Demande l’« historique de streaming étendu ».";
    case "video":
      return "Vidéos : elles ne servent pas aux statistiques.";
    case "autre":
      return "Ce n’est pas un historique d’écoute, il n’est pas utile ici.";
    case "trop-gros":
      return "Fichier anormalement gros.";
    case "archive-imbriquee":
      return "Archive dans une archive. Décompresse-la d’abord.";
    case "sans-ligne-valable":
      return "Aucune ligne lisible dans ce fichier.";
  }
}

export function texteConstat(k: Constat): string {
  switch (k.type) {
    case "copie":
      return `« ${k.nom} » est une copie de « ${k.de} », je l’ai ignorée.`;
    case "connu":
      return `« ${k.nom} » est déjà dans ton historique enregistré.`;
    case "inclus":
      return `Tout le contenu de « ${k.nom} » est déjà dans « ${k.de} », plus complet. J’ai gardé le second.`;
    case "reunis":
      return `« ${k.a} » et « ${k.b} » ont ${pluriel(k.communes, "écoute")} en commun. Je les ai réunis sans rien compter deux fois.`;
    case "nom-manquant":
      return `D’après les noms, il manque peut-être : ${k.noms.join(", ")}.`;
    case "retard":
      return `Ta dernière écoute date de ${pluriel(k.jours, "jour")} avant le téléchargement des fichiers.`;
  }
}

const enumerer = (l: number[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} et ${l.at(-1)}` : String(l[0]));

export function texteTrou(q: { debut: number; fin: number; anneesPresentes: number[]; anneesManquantes: number[] }) {
  return q.anneesManquantes.length
    ? `Tu as ${enumerer(q.anneesPresentes)}, mais pas ${enumerer(q.anneesManquantes)}. Il manque peut-être un fichier.`
    : `Aucune écoute entre le ${date(q.debut)} et le ${date(q.fin)}. Il manque peut-être un fichier.`;
}
