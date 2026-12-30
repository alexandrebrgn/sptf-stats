"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { Choix, Segments } from "@/components/Champs";
import { Colonnes } from "@/components/charts/Colonnes";
import { Courbes } from "@/components/charts/Courbes";
import { useCalcul } from "@/features/calcul";
import { useEtat } from "@/features/etat";
import { MoisVides } from "@/features/MoisVides";
import { LienFiche } from "@/features/fiche/LienFiche";
import { useParametres } from "@/features/parametres";
import { Chargement, Echec, PageStats, PeriodeVide, Titre } from "@/features/PageStats";
import { dureeEcoute, heures, majuscule, moisCourt, n, nomMois } from "@/lib/format";
import type { Evolution, MoisEvolution } from "@/lib/stats/evolution";

const H2 = "text-[clamp(21px,2.4vw,30px)]";
/** Un paramètre par place : retirer un artiste ne change pas la couleur des autres. */
const PLACES = ["a1", "a2", "a3", "a4", "a5"] as const;
const DEFAUT = 3;

function Comparaison({ e }: { e: Evolution }) {
  const { lire, changer } = useParametres();
  const choisis = PLACES.map(lire);
  const places = choisis.some(Boolean) ? choisis : PLACES.map((_, i) => (i < DEFAUT ? (e.artistes[i]?.cle ?? null) : null));
  const { donnees = [] } = useCalcul("comparaison", { artistes: places.filter((x): x is string => Boolean(x)) });
  const mettre = (i: number, cle: string | null) => changer(Object.fromEntries(PLACES.map((p, k) => [p, k === i ? cle : places[k]])));
  const libre = places.findIndex((x) => !x);
  const traces = places.flatMap((cle, i) => {
    const s = donnees.find((d) => d.cle === cle);
    return s ? [{ cle: PLACES[i], nom: s.nom, couleur: `var(--chart-${i + 1})`, valeurs: s.ecoutes }] : [];
  });
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <h2 className={H2}>Compare tes artistes</h2>
      <ul className="flex flex-wrap gap-2">
        {traces.map((t) => (
          <li key={t.cle} className="flex items-center gap-2 rounded-lg border bg-card pl-3">
            <i aria-hidden="true" className="h-1 w-5 rounded" style={{ background: t.couleur }} />
            {t.nom}
            <button type="button" disabled={traces.length < 2} aria-label={`Retirer ${t.nom}`} className="grid size-11 place-items-center disabled:opacity-40" onClick={() => mettre(PLACES.indexOf(t.cle), null)}>
              <X aria-hidden="true" className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      {libre >= 0 && (
        <Choix nom="Ajouter un artiste (5 au maximum)" value="" onChange={(x) => mettre(libre, x.target.value)} className="max-w-sm">
          <option value="">Choisir…</option>
          {e.artistes.filter((a) => !places.includes(a.cle)).map((a) => <option key={a.cle} value={a.cle}>{a.nom}</option>)}
        </Choix>
      )}
      <Courbes titre="Écoutes par mois et par artiste" periodes={e.mois.map((m) => m.mois)} traces={traces} etiquette={moisCourt} />
    </section>
  );
}

function Mois({ mois }: { mois: MoisEvolution[] }) {
  const annees = [...new Set(mois.map((m) => m.mois.slice(0, 4)))].reverse();
  const [annee, setAnnee] = useState(annees[0]);
  const active = annees.includes(annee) ? annee : annees[0];
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <h2 className={H2}>Le n° 1 de chaque mois</h2>
      <Choix nom="Année" value={active} onChange={(e) => setAnnee(e.target.value)} className="max-w-40">
        {annees.map((a) => <option key={a}>{a}</option>)}
      </Choix>
      <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Détail par mois">
        <table className="w-full min-w-[720px] text-left">
          <thead className="text-[15px] text-muted-foreground">
            <tr className="border-b">{["Mois", "Titre n° 1", "Artiste n° 1", "Écoutes", "Temps", "Titres nouveaux"].map((t, i) => <th key={t} className={`py-2 pr-4 font-normal ${i > 2 ? "text-right" : ""}`}>{t}</th>)}</tr>
          </thead>
          <tbody>
            {mois.filter((m) => m.mois.startsWith(active)).map((m) => (
              <tr key={m.mois} className="border-b align-top">
                <th scope="row" className="py-3 pr-4 font-normal whitespace-nowrap">{majuscule(nomMois(m.mois).slice(0, -5))}</th>
                <td className="py-3 pr-4">{m.titre ? <LienFiche genre="titre" ligne={m.titre} /> : "Aucune écoute"}</td>
                <td className="py-3 pr-4">{m.artiste && <LienFiche genre="artiste" ligne={m.artiste} className="font-normal" />}</td>
                <td className="py-3 pr-4 text-right tabular-nums">{n(m.ecoutes)}</td>
                <td className="py-3 pr-4 text-right whitespace-nowrap tabular-nums">{dureeEcoute(m.ms)}</td>
                <td className="py-3 pr-4 text-right tabular-nums">{n(m.nouveaux)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Contenu() {
  const { lire, changer } = useParametres();
  const { donnees: e, erreur } = useCalcul("evolution", {});
  const moisAccueil = useEtat((s) => s.accueil?.mois) ?? [];
  const ailleurs = moisAccueil.reduce((t, m) => t + m.toutes, 0);
  const parAn = lire("par") === "an";
  const enHeures = lire("mesure") === "heures";
  if (erreur) return <Echec />;
  if (!e) return <Chargement />;
  if (!e.mois.some((m) => m.ecoutes)) return <PeriodeVide ailleurs={ailleurs} />;
  const periodes = new Map<string, { ecoutes: number; ms: number; nouveaux: number; connus: number }>();
  for (const m of e.mois) {
    const cle = parAn ? m.mois.slice(0, 4) : m.mois;
    const c = periodes.get(cle) ?? { ecoutes: 0, ms: 0, nouveaux: 0, connus: 0 };
    periodes.set(cle, { ecoutes: c.ecoutes + m.ecoutes, ms: c.ms + m.ms, nouveaux: c.nouveaux + m.nouveaux, connus: c.connus + m.connus });
  }
  const donnees = [...periodes].map(([periode, c]) => ({ periode, ...c, heures: heures(c.ms) }));
  const etiquette = parAn ? String : moisCourt;
  return (
    <>
      <Titre>Évolution</Titre>
      <section className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className={H2}>{enHeures ? "Heures de musique" : "Écoutes"} par {parAn ? "année" : "mois"}</h2>
          <div className="flex flex-wrap gap-3">
            <Segments nom="Mesure" valeur={enHeures ? "heures" : "ecoutes"} options={[["ecoutes", "Écoutes"], ["heures", "Heures"]]} changer={(v) => changer({ mesure: v === "heures" ? v : null })} />
            <Segments nom="Regrouper" valeur={parAn ? "an" : "mois"} options={[["mois", "Par mois"], ["an", "Par année"]]} changer={(v) => changer({ par: v === "an" ? v : null })} />
          </div>
        </div>
        <Colonnes
          titre={`${enHeures ? "Heures" : "Écoutes"} par ${parAn ? "année" : "mois"}`}
          donnees={donnees}
          couches={[enHeures ? { cle: "heures", nom: "Heures", couleur: "var(--chart-1)" } : { cle: "ecoutes", nom: "Écoutes", couleur: "var(--chart-1)" }]}
          etiquette={etiquette}
        />
        <MoisVides mois={moisAccueil} />
      </section>
      {!parAn && (
        <section className="grid grid-cols-[minmax(0,1fr)] gap-5">
          <h2 className={H2}>Titres nouveaux ou déjà connus</h2>
          <p className="max-w-[62ch] text-[#d5cee8]">Un titre est nouveau le mois où tu l’écoutes pour la première fois dans tes fichiers. Les tout premiers mois en comptent donc beaucoup.</p>
          <Colonnes titre="Titres nouveaux et déjà connus par mois" donnees={donnees} couches={[{ cle: "connus", nom: "Déjà connus", couleur: "var(--chart-1)" }, { cle: "nouveaux", nom: "Nouveaux", couleur: "var(--chart-2)" }]} etiquette={etiquette} />
        </section>
      )}
      <Comparaison e={e} />
      <Mois mois={e.mois} />
    </>
  );
}

export const PageEvolution = () => <PageStats><Contenu /></PageStats>;
