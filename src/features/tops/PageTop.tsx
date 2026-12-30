"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Choix, Segments, Texte } from "@/components/Champs";
import { Pagination } from "@/components/Pagination";
import { useCalcul } from "@/features/calcul";
import { useEtat } from "@/features/etat";
import { LienFiche, ouvrirFiche } from "@/features/fiche/LienFiche";
import { useParametres } from "@/features/parametres";
import { Chargement, Echec, PageStats, PeriodeVide, Titre } from "@/features/PageStats";
import { dureeEcoute, majuscule, n, nomMois, pluriel } from "@/lib/format";
import { cleArtiste } from "@/lib/spotify/nettoyage";
import type { Genre, Tri } from "@/lib/stats/classement";
import { type LigneTop, periodePrecedente } from "@/lib/stats/tops";

const NOMS: Record<Genre, string> = { titre: "Titres", artiste: "Artistes", album: "Albums" };
const GENRES = Object.keys(NOMS) as Genre[];

function Mouvement({ l }: { l: LigneTop }) {
  if (l.rangAvant === undefined) return null;
  if (l.rangAvant === null) return <span className="text-highlight">Nouveau</span>;
  const ecart = l.rangAvant - l.rang;
  if (!ecart) return <span className="text-muted-foreground"><span aria-hidden="true">=</span><span className="sr-only">Même rang</span></span>;
  return (
    <span className={ecart > 0 ? "text-[#7fd69a]" : "text-muted-foreground"}>
      <span aria-hidden="true">{ecart > 0 ? "▲" : "▼"} {n(Math.abs(ecart))}</span>
      <span className="sr-only">{ecart > 0 ? "Gagne" : "Perd"} {pluriel(Math.abs(ecart), "place")}</span>
    </span>
  );
}

/** Attend une courte pause avant de lancer la recherche. */
function Recherche({ valeur, changer }: { valeur: string; changer: (v: string) => void }) {
  const [texte, setTexte] = useState(valeur);
  useEffect(() => {
    if (texte === valeur) return;
    const t = setTimeout(() => changer(texte), 250);
    return () => clearTimeout(t);
  }, [texte, valeur, changer]);
  return <Texte nom="Rechercher" type="search" value={texte} onChange={(e) => setTexte(e.target.value)} />;
}

function Classement({ genre }: { genre: Genre }) {
  const { lire, changer } = useParametres();
  const mois = useEtat((s) => s.accueil?.mois) ?? [];
  const periode = /^\d{4}(-\d{2})?$/.test(lire("periode") ?? "") ? lire("periode")! : "tout";
  const tri: Tri = lire("tri") === "temps" ? "temps" : "ecoutes";
  const recherche = lire("q") ?? "";
  const { donnees, erreur, enCours } = useCalcul("top", { genre, periode, tri, recherche, page: Number(lire("page")) || 1 });

  const annees = [...new Set(mois.map((m) => m.mois.slice(0, 4)))].reverse();
  const ailleurs = mois.filter((m) => periode === "tout" || m.mois.startsWith(periode)).reduce((s, m) => s + m.toutes, 0);
  const conserves = new URLSearchParams([["periode", lire("periode")], ["tri", lire("tri")]].filter((x): x is [string, string] => Boolean(x[1]))).toString();
  const compare = donnees?.lignes.some((l) => l.rangAvant !== undefined);
  const precedente = periodePrecedente(periode);

  return (
    <>
      <Titre>{NOMS[genre]} {periode === "tout" ? "les plus écoutés" : periode.length === 4 ? `de ${periode}` : `de ${nomMois(periode)}`}</Titre>
      <div className="grid gap-4">
        <nav aria-label="Classements" className="flex gap-4">
          {GENRES.map((g) => (
            <Link key={g} href={`/${g}s${conserves && `?${conserves}`}`} aria-current={g === genre ? "page" : undefined} className="py-2 font-semibold text-muted-foreground underline aria-[current]:text-foreground aria-[current]:no-underline">
              {NOMS[g]}
            </Link>
          ))}
        </nav>
        <div className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
          <Choix nom="Période" value={periode} onChange={(e) => changer({ periode: e.target.value === "tout" ? null : e.target.value, page: null })}>
            <option value="tout">Depuis le début</option>
            <optgroup label="Par année">{annees.map((a) => <option key={a}>{a}</option>)}</optgroup>
            {annees.map((a) => (
              <optgroup key={a} label={`Mois de ${a}`}>
                {mois.filter((m) => m.mois.startsWith(a)).reverse().map((m) => <option key={m.mois} value={m.mois}>{majuscule(nomMois(m.mois))}</option>)}
              </optgroup>
            ))}
          </Choix>
          <Recherche key={genre} valeur={recherche} changer={(q) => changer({ q: q || null, page: null }, true)} />
          <Segments nom="Trier par" valeur={tri} options={[["ecoutes", "Écoutes"], ["temps", "Temps"]]} changer={(t) => changer({ tri: t === "ecoutes" ? null : t, page: null })} />
        </div>
      </div>
      {erreur ? <Echec /> : !donnees ? <Chargement /> : !donnees.lignes.length ? (
        recherche ? <p>Rien ne correspond à « {recherche} ».</p> : <PeriodeVide ailleurs={ailleurs} />
      ) : (
        <div aria-busy={enCours} className="grid gap-6">
          <p className="text-muted-foreground" aria-live="polite">
            {n(donnees.total)} {donnees.total > 1 ? NOMS[genre].toLowerCase() : genre}
            {compare && precedente && `. Évolution par rapport à ${precedente.length === 4 ? precedente : nomMois(precedente)}`}
          </p>
          <ol>
            {donnees.lignes.map((l) => (
              <li key={l.cle} className="grid grid-cols-[3ch_minmax(0,1fr)_auto] items-center gap-x-4 border-b py-3">
                <span className="text-muted-foreground tabular-nums">{l.rang}</span>
                <span className="grid justify-items-start leading-snug">
                  <LienFiche genre={genre} ligne={l} />
                  {l.artiste && (
                    <button type="button" onClick={() => ouvrirFiche("artiste", cleArtiste(l.artiste))} className="text-left text-[15px] text-muted-foreground [overflow-wrap:anywhere] hover:underline">
                      {l.artiste}
                    </button>
                  )}
                </span>
                <span className="grid justify-items-end leading-snug tabular-nums">
                  <b>{tri === "temps" ? dureeEcoute(l.ms) : n(l.ecoutes)}</b>
                  <span className="text-[15px]">
                    {compare ? <Mouvement l={l} /> : <span className="text-muted-foreground">{tri === "temps" ? pluriel(l.ecoutes, "écoute") : dureeEcoute(l.ms)}</span>}
                  </span>
                </span>
                <i aria-hidden="true" className="col-start-2 mt-2 block h-1 rounded-r bg-primary" style={{ width: `${((tri === "temps" ? l.ms : l.ecoutes) / donnees.max) * 100}%` }} />
              </li>
            ))}
          </ol>
          <Pagination page={donnees.page} pages={donnees.pages} changer={(p) => { changer({ page: p === 1 ? null : String(p) }); scrollTo({ top: 0 }); }} />
        </div>
      )}
    </>
  );
}

export const PageTop = ({ genre }: { genre: Genre }) => <PageStats><Classement genre={genre} /></PageStats>;
