"use client";

import { useState } from "react";
import { Bouton, styleBouton } from "@/components/Bouton";
import { Choix, Segments } from "@/components/Champs";
import { useCalcul } from "@/features/calcul";
import { useEtat } from "@/features/etat";
import { LienFiche } from "@/features/fiche/LienFiche";
import { useParametres } from "@/features/parametres";
import { Chargement, Echec, PageStats, Titre } from "@/features/PageStats";
import { estTitreSpotify, lienSpotify, n, pluriel } from "@/lib/format";
import { anneeDe } from "@/lib/spotify/dates";
import type { Niveau, Retrouve } from "@/lib/stats/redecouverte";
import { MiniCourbe } from "./Carte";
import { raison } from "./phrases";
import { Pile } from "./Pile";

const NIVEAUX = [["strict", "Strict"], ["equilibre", "Équilibré"], ["large", "Large"]] as const;

function Actions({ r }: { r: Retrouve }) {
  const { aReecouter, masques } = useEtat((s) => s.preferences);
  const marquer = useEtat((s) => s.marquer);
  const masque = masques.includes(r.id);
  return (
    <div className="flex flex-wrap gap-2">
      {estTitreSpotify(r.id) && <a className={styleBouton("discret", "min-h-11 px-4")} href={lienSpotify(r.id)} target="_blank" rel="noopener noreferrer">Écouter sur Spotify</a>}
      <Bouton variante="discret" className="min-h-11 px-4 aria-pressed:border-highlight" aria-pressed={aReecouter.includes(r.id)} onClick={() => marquer("aReecouter", r.id)}>À réécouter</Bouton>
      <Bouton variante="discret" className="min-h-11 px-4" onClick={() => marquer("masques", r.id)}>{masque ? "Proposer à nouveau" : "Ne plus proposer"}</Bouton>
    </div>
  );
}

function CopierLiens({ liste }: { liste: Retrouve[] }) {
  const [etat, setEtat] = useState<"" | "copie" | "echec">("");
  const liens = [...new Set(liste.map((r) => r.id).filter(estTitreSpotify))].map(lienSpotify);
  return (
    <div className="grid gap-2">
      <Bouton
        disabled={!liens.length}
        className="justify-self-start"
        onClick={() => navigator.clipboard.writeText(liens.join("\n")).then(() => setEtat("copie"), () => setEtat("echec"))}
      >
        Copier les {liens.length > 1 ? `${n(liens.length)} liens` : "liens"}
      </Bouton>
      <p role="status" className="text-[15px] text-muted-foreground">
        {etat === "copie" ? "Copié : un lien Spotify par ligne, prêt à coller." : etat === "echec" ? "Ton navigateur a refusé la copie. Autorise le presse-papiers, puis réessaie." : "Pour les coller dans une playlist de l’application Spotify."}
      </p>
    </div>
  );
}

function Cartes({ liste, favori }: { liste: Retrouve[]; favori: boolean }) {
  const [depart, setDepart] = useState(0);
  const [dessus, setDessus] = useState(0);
  const i = Math.min(dessus, liste.length - 1);
  const aller = (x: number) => {
    const cible = (x + liste.length) % liste.length;
    setDepart(cible);
    setDessus(cible);
  };
  const r = liste[i];
  return (
    <div className="grid items-center gap-10 md:grid-cols-2">
      <Pile liste={liste} favori={favori} depart={Math.min(depart, liste.length - 1)} changer={setDessus} />
      <div className="grid gap-5">
        <div aria-live="polite" className="grid justify-items-start gap-2">
          <p className="text-muted-foreground">Carte {i + 1} sur {liste.length}</p>
          <LienFiche genre="titre" ligne={r} className="font-heading text-2xl" />
          <p className="text-muted-foreground">{r.artiste}</p>
          <p>{raison(r, favori)}</p>
        </div>
        <Actions r={r} />
        <div className="flex flex-wrap gap-2">
          <Bouton variante="discret" disabled={liste.length < 2} onClick={() => aller(i - 1)}>Précédent</Bouton>
          <Bouton variante="discret" disabled={liste.length < 2} onClick={() => aller(i + 1)}>Suivant</Bouton>
          <Bouton disabled={liste.length < 2} onClick={() => aller(i + 1 + Math.floor(Math.random() * (liste.length - 1)))}>Surprends-moi</Bouton>
        </div>
      </div>
    </div>
  );
}

function Contenu() {
  const { lire, changer } = useParametres();
  const niveau: Niveau = NIVEAUX.find(([v]) => v === lire("reglage"))?.[0] ?? "equilibre";
  const favori = lire("rayon") === "favoris";
  const enListe = lire("vue") === "liste";
  const { aReecouter, masques } = useEtat((s) => s.preferences);
  const [voirMasques, setVoirMasques] = useState(false);
  const { donnees, erreur, enCours } = useCalcul("redecouverte", { niveau });
  if (erreur) return <Echec />;
  if (!donnees) return <Chargement />;

  const toutes = favori ? donnees.favoris : donnees.disparus;
  const annee = lire("annee");
  const artiste = lire("artiste");
  const reste = toutes.filter((r) => masques.includes(r.id)).length;
  const base = toutes.filter((r) => masques.includes(r.id) === voirMasques);
  const annees = [...new Set(base.map((r) => String(anneeDe(r.debutPic))))].sort();
  const artistes = [...new Set(base.map((r) => r.artiste))].sort((a, b) => a.localeCompare(b));
  const liste = base.filter(
    (r) => (!annee || String(anneeDe(r.debutPic)) === annee) && (!artiste || r.artiste === artiste) && (lire("choix") !== "reecouter" || aReecouter.includes(r.id)),
  );
  const filtre = Boolean(annee || artiste || lire("choix") || voirMasques);

  return (
    <>
      <Titre texte={favori ? `Tes grands favoris : plus de ${donnees.totalMax} écoutes, puis plus rien.` : "Les titres que tu as écoutés en boucle quelques semaines, puis abandonnés presque du jour au lendemain."}>
        Redécouverte
      </Titre>
      <div className="grid gap-4">
        <div className="flex flex-wrap gap-3">
          <Segments nom="Rayon" valeur={favori ? "favoris" : "disparus"} options={[["disparus", "Titres disparus"], ["favoris", "Grands favoris oubliés"]]} changer={(v) => changer({ rayon: v === "favoris" ? v : null, annee: null, artiste: null })} />
          {!favori && <Segments nom="Réglage" valeur={niveau} options={NIVEAUX} changer={(v) => changer({ reglage: v === "equilibre" ? null : v })} />}
          <Segments nom="Affichage" valeur={enListe ? "liste" : "cartes"} options={[["cartes", "Cartes"], ["liste", "Liste"]]} changer={(v) => changer({ vue: v === "liste" ? v : null })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Choix nom="Année du pic" value={annee ?? ""} onChange={(e) => changer({ annee: e.target.value || null })}>
            <option value="">Toutes</option>
            {annees.map((a) => <option key={a}>{a}</option>)}
          </Choix>
          <Choix nom="Artiste" value={artiste ?? ""} onChange={(e) => changer({ artiste: e.target.value || null })}>
            <option value="">Tous</option>
            {artistes.map((a) => <option key={a}>{a}</option>)}
          </Choix>
          <Choix nom="Tes choix" value={voirMasques ? "masques" : (lire("choix") ?? "")} onChange={(e) => { setVoirMasques(e.target.value === "masques"); changer({ choix: e.target.value === "reecouter" ? "reecouter" : null }); }}>
            <option value="">Tous les titres proposés</option>
            <option value="reecouter">À réécouter</option>
            <option value="masques">Ne plus proposer ({reste})</option>
          </Choix>
        </div>
      </div>
      {liste.length ? (
        <div aria-busy={enCours} className="grid gap-10">
          <p aria-live="polite">{pluriel(liste.length, "titre retrouvé", "titres retrouvés")}</p>
          {enListe ? (
            <ol className="grid">
              {liste.map((r) => (
                <li key={r.cle} className="grid items-center gap-x-8 gap-y-3 border-b py-5 md:grid-cols-[minmax(0,1fr)_220px]">
                  <div className="grid justify-items-start gap-2">
                    <LienFiche genre="titre" ligne={r} />
                    <p className="text-[15px] text-muted-foreground">{r.artiste}</p>
                    <p>{raison(r, favori)}{r.zappe && !favori && <span className="text-highlight"> Tu le zappais.</span>}</p>
                    <Actions r={r} />
                  </div>
                  <MiniCourbe r={r} />
                </li>
              ))}
            </ol>
          ) : (
            <Cartes key={`${favori}/${niveau}/${annee}/${artiste}/${liste.length}`} liste={liste} favori={favori} />
          )}
          {!voirMasques && <CopierLiens liste={liste} />}
        </div>
      ) : (
        <div className="grid justify-items-start gap-4 rounded-xl border bg-card p-6">
          <p>{filtre ? "Aucun titre avec ces filtres." : "Aucun titre retrouvé. Il faut un historique assez long : le titre doit avoir disparu depuis au moins six mois."}</p>
          {filtre ? (
            <Bouton variante="discret" onClick={() => { setVoirMasques(false); changer({ annee: null, artiste: null, choix: null }); }}>Retirer les filtres</Bouton>
          ) : !favori && niveau !== "large" && (
            <Bouton variante="discret" onClick={() => changer({ reglage: "large" })}>Essayer le réglage Large</Bouton>
          )}
        </div>
      )}
      <details className="max-w-[70ch] text-[#d5cee8]">
        <summary className="py-2 font-semibold text-foreground">Comment ces titres sont choisis</summary>
        <p className="py-2">Un titre est retenu si la plupart de ses écoutes tiennent en 30 jours, s’il a presque disparu ensuite, et s’il n’a plus été joué depuis au moins six mois alors que tu écoutais encore beaucoup de musique.</p>
        <p className="py-2">Les écoutes comptées suivent ton choix de plateformes. Seule exception : la dernière écoute est vérifiée partout, même sur les plateformes décochées. Un titre encore joué ailleurs n’a pas disparu.</p>
      </details>
    </>
  );
}

export const PageRedecouverte = () => <PageStats><Contenu /></PageStats>;
