"use client";

import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { styleBouton } from "@/components/Bouton";
import { Choix } from "@/components/Champs";
import { Colonnes } from "@/components/charts/Colonnes";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useCalcul } from "@/features/calcul";
import { useEtat } from "@/features/etat";
import { changerAdresse, useParametres } from "@/features/parametres";
import { date, dureeEcoute, estTitreSpotify, lienSpotify, moisCourt, n, nomMois, pluriel } from "@/lib/format";
import type { Genre, Ligne } from "@/lib/stats/classement";
import type { Fiche } from "@/lib/stats/fiche";
import { A_CLASSER, styleDe, STYLES } from "@/lib/stats/styles";
import { LienFiche, ouvrirFiche } from "./LienFiche";

const NOMS: Record<Genre, string> = { titre: "Titre", artiste: "Artiste", album: "Album" };
const fermer = () => changerAdresse({ fiche: null });

function Liste({ titre, genre, lignes }: { titre: string; genre: Genre; lignes: Ligne[] }) {
  if (!lignes.length) return null;
  return (
    <section className="grid content-start gap-2">
      <h3 className="text-lg">{titre}</h3>
      <ol>
        {lignes.map((l) => (
          <li key={l.cle} className="flex items-baseline justify-between gap-4 border-b py-2">
            <LienFiche genre={genre} ligne={l} className="font-normal" />
            <span className="tabular-nums">{n(l.ecoutes)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Style({ cle }: { cle: string }) {
  const genres = useEtat((s) => s.preferences.genres);
  const classer = useEtat((s) => s.classerArtiste);
  const actuel = styleDe(cle, genres);
  return (
    <Choix nom="Style de cet artiste" value={actuel} onChange={(e) => classer(cle, e.target.value)} className="max-w-xs">
      {[...new Set([...STYLES, actuel, A_CLASSER])].map((s) => <option key={s}>{s}</option>)}
    </Choix>
  );
}

function Contenu({ f }: { f: Fiche }) {
  const { ligne } = f;
  const record = f.mois.reduce((a, b) => (b.ecoutes > a.ecoutes ? b : a));
  const faits: [string, string][] = [
    ["écoutes", n(ligne.ecoutes)],
    ["rang", `n° ${n(f.rang)}`],
    ["temps d’écoute", dureeEcoute(ligne.ms)],
    ["jours d’écoute", n(ligne.jours)],
  ];
  return (
    <>
      <div className="grid gap-2 pr-12">
        <DialogDescription className="text-[15px] text-muted-foreground">{NOMS[f.genre]}</DialogDescription>
        <DialogTitle className="text-[clamp(23px,3vw,34px)] leading-tight [overflow-wrap:anywhere]">{ligne.nom}</DialogTitle>
        {ligne.artiste && (
          <button type="button" className="justify-self-start text-left text-lg underline" onClick={() => ouvrirFiche("artiste", f.cleArtiste)}>
            {ligne.artiste}
          </button>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {faits.map(([nom, valeur]) => (
          <div key={nom} className="flex flex-col-reverse justify-end">
            <dt className="text-[15px] text-muted-foreground">{nom}</dt>
            <dd className="font-heading text-xl font-bold">{valeur}</dd>
          </div>
        ))}
      </dl>
      <p>
        {f.premiere === f.derniere
          ? `Écouté seulement le ${date(f.premiere)}.`
          : `Première écoute le ${date(f.premiere)}, dernière le ${date(f.derniere)}. Meilleur mois : ${nomMois(record.mois)}, avec ${pluriel(record.ecoutes, "écoute")}.`}
      </p>
      <Colonnes
        titre="Écoutes par mois"
        donnees={f.mois.map((m) => ({ periode: m.mois, ecoutes: m.ecoutes }))}
        couches={[{ cle: "ecoutes", nom: "Écoutes", couleur: "var(--chart-1)" }]}
        etiquette={moisCourt}
        hauteur={180}
      />
      {f.genre === "titre" && estTitreSpotify(ligne.id) && (
        <a className={styleBouton("discret", "justify-self-start")} href={lienSpotify(ligne.id)} target="_blank" rel="noopener noreferrer">
          Écouter sur Spotify
        </a>
      )}
      {f.genre === "artiste" && <Style cle={f.cleArtiste} />}
      <div className="grid gap-8 sm:grid-cols-2">
        <Liste titre={f.genre === "titre" ? "Autres titres de l’artiste" : "Titres"} genre="titre" lignes={f.titres} />
        <Liste titre="Albums" genre="album" lignes={f.albums} />
      </div>
    </>
  );
}

function Charger({ genre, reference }: { genre: Genre; reference: string }) {
  const { donnees, enCours } = useCalcul("fiche", { genre, reference });
  if (enCours) return <DialogTitle className="text-xl">Calcul en cours…</DialogTitle>;
  if (donnees) return <Contenu f={donnees} />;
  return (
    <>
      <DialogTitle className="text-xl">Aucune écoute</DialogTitle>
      <DialogDescription className="text-base">Rien sur les plateformes choisies.</DialogDescription>
    </>
  );
}

/** Ouverte par l'adresse, sur n'importe quelle page. */
export function FenetreFiche() {
  const { lire } = useParametres();
  const pret = useEtat((s) => s.choixValide && s.plateformes.length > 0);
  const chemin = usePathname();
  const valeur = lire("fiche") ?? "";
  const coupure = valeur.indexOf(":");
  const genre = valeur.slice(0, coupure) as Genre;
  const ouverte = pret && Object.hasOwn(NOMS, genre);
  return (
    <Dialog key={chemin} open={ouverte} onOpenChange={(o) => !o && fermer()}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto p-6 text-base sm:max-w-3xl sm:p-8">
        {ouverte && <Charger genre={genre} reference={valeur.slice(coupure + 1)} />}
        <DialogClose className="absolute top-4 right-4 grid size-11 place-items-center rounded-lg border bg-card" aria-label="Fermer">
          <X aria-hidden="true" />
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
