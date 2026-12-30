"use client";

import dynamic from "next/dynamic";
import { Choix } from "@/components/Champs";
import { Pagination } from "@/components/Pagination";
import { useCalcul } from "@/features/calcul";
import { useCalme, usePetitEcran } from "@/features/calme";
import { useEtat } from "@/features/etat";
import { LienFiche } from "@/features/fiche/LienFiche";
import { useParametres } from "@/features/parametres";
import { Chargement, Echec, PageStats, PeriodeVide, Titre } from "@/features/PageStats";
import { n, nomMois, pluriel } from "@/lib/format";
import { PAR_PAGE } from "@/lib/stats/tops";
import { A_CLASSER } from "@/lib/stats/styles";

const OptionWheel = dynamic(() => import("@/components/ui/OptionWheel"), { ssr: false });
const pourcent = (x: number) => `${(x * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;

function Detail({ nom }: { nom: string }) {
  const { lire, changer } = useParametres();
  const corrections = useEtat((s) => s.preferences.genres);
  const { donnees: d, enCours } = useCalcul("genre", { corrections, nom, page: Number(lire("page")) || 1 });
  if (!d) return enCours ? <Chargement /> : null;
  return (
    <div aria-busy={enCours} className="grid gap-8">
      <Titre texte={d.nom === A_CLASSER ? "Artistes dont le style n’est pas connu. Ouvre la fiche d’un artiste pour lui en donner un." : `Ton pic : ${nomMois(d.moisRecord.mois)}, avec ${pluriel(d.moisRecord.ecoutes, "écoute")}.`}>{d.nom}</Titre>
      <dl className="grid grid-cols-3 gap-4">
        {[["écoutes", n(d.ecoutes)], ["du total", pourcent(d.part)], ["titres", n(d.total)]].map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse justify-end">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="font-heading text-[clamp(18px,2.4vw,28px)] font-bold">{v}</dd>
          </div>
        ))}
      </dl>
      <section className="grid gap-3">
        <h2 className="text-xl">Artistes principaux</h2>
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          {d.artistes.map((a) => <li key={a.cle}><LienFiche genre="artiste" ligne={a} /> <span className="text-muted-foreground tabular-nums">{n(a.ecoutes)}</span></li>)}
        </ul>
      </section>
      <section className="grid gap-3">
        <h2 className="text-xl">Titres</h2>
        <ol>
          {d.titres.map((l, i) => (
            <li key={l.cle} className="grid grid-cols-[3ch_minmax(0,1fr)_auto] items-center gap-x-4 border-b py-3">
              <span className="text-muted-foreground tabular-nums">{(d.page - 1) * PAR_PAGE + i + 1}</span>
              <span className="grid justify-items-start leading-snug">
                <LienFiche genre="titre" ligne={l} />
                <span className="text-[15px] text-muted-foreground">{l.artiste}</span>
              </span>
              <b className="tabular-nums">{n(l.ecoutes)}</b>
            </li>
          ))}
        </ol>
        <Pagination page={d.page} pages={d.pages} changer={(p) => { changer({ page: p === 1 ? null : String(p) }); scrollTo({ top: 0 }); }} />
      </section>
    </div>
  );
}

function Contenu() {
  const { lire, changer } = useParametres();
  const corrections = useEtat((s) => s.preferences.genres);
  const ailleurs = useEtat((s) => s.accueil?.mois.reduce((t, m) => t + m.toutes, 0));
  const { donnees: g, erreur } = useCalcul("genres", { corrections });
  const calme = useCalme();
  const petit = usePetitEcran();
  if (erreur) return <Echec />;
  if (!g) return <Chargement />;
  if (!g.total) return <PeriodeVide ailleurs={ailleurs} />;
  const noms = g.styles.map((s) => s.nom);
  const demande = lire("style");
  const actuel = demande && noms.includes(demande) ? demande : noms[0];
  const choisir = (style: string) => style !== actuel && changer({ style, page: null });
  return (
    <div className="grid items-start gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
      <aside className="grid gap-4 md:order-2">
        <Choix nom="Style" value={actuel} onChange={(e) => choisir(e.target.value)}>
          {g.styles.map((s) => <option key={s.nom} value={s.nom}>{s.nom} ({n(s.ecoutes)})</option>)}
        </Choix>
        <div className="h-[260px] md:h-[480px]">
          <OptionWheel
            key={`${actuel}/${noms.join()}`}
            items={noms}
            defaultSelected={noms.indexOf(actuel)}
            onChange={(i) => choisir(noms[i])}
            side="right"
            loop={noms.length > 8}
            fontSize={petit ? 1.2 : 1.5}
            spacing={1.6}
            tilt={5}
            curve={0.8}
            blur={calme ? 0 : 0.7}
            fade={0.2}
            minOpacity={0}
            inset={petit ? 24 : 40}
            smoothing={calme ? 1 : 170}
            textColor="#B5AECB"
            activeColor="#FFB347"
          />
        </div>
        <p className={g.couverture < 0.5 ? "rounded-xl border border-highlight bg-card p-4" : "text-[15px] text-muted-foreground"}>
          {g.couverture < 0.5 && <strong>Cette page est partielle. </strong>}
          Le style est connu pour {pourcent(g.couverture)} de tes écoutes. Spotify ne le fournit pas : il a été attribué artiste par artiste, de façon approximative. Tu peux le corriger depuis la fiche d’un artiste.
        </p>
      </aside>
      <Detail nom={actuel} />
    </div>
  );
}

export const PageGenres = () => <PageStats><Contenu /></PageStats>;
