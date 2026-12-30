"use client";

import { useState } from "react";
import { Choix } from "@/components/Champs";
import { creerIntensite } from "@/components/charts/intensite";
import { Legende } from "@/components/charts/Legende";
import { useCalcul } from "@/features/calcul";
import { useEtat } from "@/features/etat";
import { MoisVides } from "@/features/MoisVides";
import { LienFiche } from "@/features/fiche/LienFiche";
import { Chargement, Echec, PageStats, PeriodeVide, Titre } from "@/features/PageStats";
import { date, dureeEcoute, n, pluriel } from "@/lib/format";
import { jourDe } from "@/lib/spotify/dates";
import type { StatsAccueil } from "@/lib/stats/accueil";

const JOURS = "lundi mardi mercredi jeudi vendredi samedi dimanche".split(" ");
const MOIS = "Janv. Févr. Mars Avr. Mai Juin Juil. Août Sept. Oct. Nov. Déc.".split(" ");
const H2 = "text-[clamp(21px,2.4vw,30px)]";
const regions = new Intl.DisplayNames("fr", { type: "region", fallback: "none" });
const nomPays = (code: string) => {
  try {
    return (code !== "ZZ" && regions.of(code)) || "Pays inconnu";
  } catch {
    return "Pays inconnu";
  }
};

function Semaine({ grille }: { grille: number[][] }) {
  const couleur = creerIntensite(grille.flat());
  const [info, setInfo] = useState("");
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <h2 className={H2}>Ta semaine type</h2>
      <p className="min-h-[1.6em] text-[#d5cee8]" aria-live="polite">{info || "Touche une case pour voir le détail."}</p>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[640px] table-fixed border-separate border-spacing-[2px]">
          <caption className="sr-only">Écoutes par jour de la semaine et par heure</caption>
          <thead>
            <tr>
              <td className="w-20" />
              {grille[0].map((_, h) => <th key={h} scope="col" className="text-[13px] font-normal text-muted-foreground"><span className={h % 3 ? "sr-only" : ""}>{h} h</span></th>)}
            </tr>
          </thead>
          <tbody>
            {grille.map((heures, j) => (
              <tr key={JOURS[j]}>
                <th scope="row" className="pr-2 text-left text-[15px] font-normal text-muted-foreground first-letter:uppercase">{JOURS[j]}</th>
                {heures.map((v, h) => {
                  const texte = `${JOURS[j]}, de ${h} h à ${h + 1} h : ${pluriel(v, "écoute")}`;
                  return (
                    <td key={h} onPointerEnter={() => setInfo(texte)} onClick={() => setInfo(texte)} className="h-8 rounded-sm" style={{ background: couleur(v) }}>
                      <span className="sr-only">{n(v)}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Legende />
    </section>
  );
}

function Calendrier({ s }: { s: StatsAccueil }) {
  const annees = s.annees.map((a) => a.annee).reverse();
  const [choisie, setAnnee] = useState(annees[0]);
  const annee = annees.includes(choisie) ? choisie : annees[0];
  const [info, setInfo] = useState("");
  const couleur = creerIntensite(s.parJour);
  const premier = jourDe(annee);
  // Lundi en haut : décalage du 1er janvier dans sa semaine.
  const decalage = (premier + 3) % 7;
  const jours = Array.from({ length: jourDe(annee + 1) - premier }, (_, i) => premier + i);
  const total = jours.reduce((t, j) => t + (s.parJour[j - s.origine] ?? 0), 0);
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <h2 className={H2}>Jour par jour</h2>
      <Choix nom="Année" value={annee} onChange={(e) => setAnnee(Number(e.target.value))} className="max-w-40">
        {annees.map((a) => <option key={a}>{a}</option>)}
      </Choix>
      <p className="min-h-[1.6em] text-[#d5cee8]" aria-live="polite">{info || `${pluriel(total, "écoute")} en ${annee}`}</p>
      <div className="relative overflow-x-auto pb-2">
        <div role="img" aria-label={`Calendrier ${annee} : ${pluriel(total, "écoute")}`} className="grid min-w-[760px] grid-flow-col gap-[2px]" style={{ gridTemplateRows: "20px repeat(7, 13px)", gridTemplateColumns: `repeat(${Math.ceil((decalage + jours.length) / 7)}, minmax(0, 1fr))` }}>
          {MOIS.map((m, i) => (
            <span key={m} className="text-[13px] whitespace-nowrap text-muted-foreground" style={{ gridRow: 1, gridColumn: Math.floor((jourDe(annee, i) - premier + decalage) / 7) + 1, width: 0 }}>{m}</span>
          ))}
          {jours.map((j, i) => {
            const v = s.parJour[j - s.origine] ?? 0;
            const texte = `${date(j)} : ${v ? pluriel(v, "écoute") : "aucune écoute"}`;
            const hors = j < s.debut || j > s.fin;
            return (
              <i
                key={j}
                onPointerEnter={() => setInfo(texte)}
                onClick={() => setInfo(texte)}
                className="rounded-[2px]"
                style={{ gridRow: ((i + decalage) % 7) + 2, gridColumn: Math.floor((i + decalage) / 7) + 1, background: hors ? "transparent" : couleur(v), border: hors ? "1px solid var(--border)" : undefined }}
              />
            );
          })}
        </div>
      </div>
      <Legende />
      <MoisVides mois={s.mois.filter((m) => m.mois.startsWith(String(annee)))} />
      <details>
        <summary className="py-2 text-muted-foreground">Voir les chiffres par mois</summary>
        <ul className="max-w-sm">
          {s.mois.filter((m) => m.mois.startsWith(String(annee))).map((m) => (
            <li key={m.mois} className="flex justify-between border-b py-2"><span>{MOIS[Number(m.mois.slice(5)) - 1]}</span><span className="tabular-nums">{n(m.ecoutes)}</span></li>
          ))}
        </ul>
      </details>
    </section>
  );
}

function Contenu() {
  const { donnees: m, erreur, enCours } = useCalcul("moments", {});
  const accueil = useEtat((s) => s.accueil);
  if (erreur) return <Echec />;
  if (!m) return enCours ? <Chargement /> : <PeriodeVide ailleurs={accueil?.mois.reduce((t, x) => t + x.toutes, 0)} />;
  const total = m.grille.flat().reduce((a, b) => a + b, 0);
  const records = [
    { titre: "Ta plus grosse journée", valeur: pluriel(m.jourRecord.ecoutes, "écoute"), texte: `Le ${date(m.jourRecord.jour)}, soit ${dureeEcoute(m.jourRecord.ms)} de musique.` },
    { titre: "Ta plus longue série", valeur: pluriel(m.serie.jours, "jour"), texte: `Avec de la musique chaque jour, du ${date(m.serie.debut)} au ${date(m.serie.fin)}.` },
    { titre: "Le plus en boucle en un jour", valeur: pluriel(m.boucle.ecoutes, "écoute"), texte: <><LienFiche genre="titre" ligne={m.boucle.titre} />, {m.boucle.titre.artiste}, le {date(m.boucle.jour)}.</> },
    { titre: "La nuit", valeur: `${Math.round((m.nuit / total) * 100)} %`, texte: "C’est la part de tes écoutes entre minuit et 6 h." },
  ];
  return (
    <>
      <Titre>Moments</Titre>
      <section aria-label="Records" className="grid gap-8 sm:grid-cols-2">
        {records.map((r) => (
          <div key={r.titre} className="grid content-start gap-1 border-t pt-4">
            <h2 className="font-sans text-base font-normal text-muted-foreground">{r.titre}</h2>
            <p className="font-heading text-[clamp(22px,2.6vw,32px)] font-bold">{r.valeur}</p>
            <p className="text-[#d5cee8]">{r.texte}</p>
          </div>
        ))}
      </section>
      <Semaine grille={m.grille} />
      {accueil && <Calendrier s={accueil} />}
      <section className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <h2 className={H2}>{m.pays.length > 1 ? "Les pays où tu écoutes" : "Ton pays d’écoute"}</h2>
        <ul className="max-w-2xl">
          {m.pays.slice(0, 100).map((p) => (
            <li key={p.code} className="flex justify-between gap-4 border-b py-3"><span>{nomPays(p.code)}</span><b className="tabular-nums">{n(p.ecoutes)}</b></li>
          ))}
        </ul>
      </section>
    </>
  );
}

export const PageMoments = () => <PageStats><Contenu /></PageStats>;
