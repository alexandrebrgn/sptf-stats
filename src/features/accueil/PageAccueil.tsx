"use client";

import Link from "next/link";
import { styleBouton } from "@/components/Bouton";
import { Disque } from "@/components/charts/Disque";
import BlurText from "@/components/ui/BlurText";
import CountUp from "@/components/ui/CountUp";
import ScrollVelocity from "@/components/ui/ScrollVelocity";
import { useCalme } from "@/features/calme";
import { useEtat } from "@/features/etat";
import { duree, enLettres, heures, majuscule } from "@/lib/format";
import type { StatsAccueil } from "@/lib/stats/accueil";
import { ApercuRedecouverte } from "@/features/redecouverte/Apercu";
import { Annees } from "./Annees";
import { Bienvenue } from "./Bienvenue";
import { Courbe } from "./Courbe";
import { Fond } from "./Fond";
import { Tops } from "./Tops";

function Chiffre({ valeur, nom, suffixe = "" }: { valeur: number; nom: string; suffixe?: string }) {
  const calme = useCalme();
  return (
    <div>
      <dd className="font-heading text-[clamp(24px,3vw,38px)] leading-tight font-bold whitespace-nowrap">
        <CountUp to={valeur} separator={"\u202f"} suffix={suffixe} duration={calme ? 0.01 : 1.6} />
      </dd>
      <dt className="text-[#d5cee8]">{nom}</dt>
    </div>
  );
}

function Bandeau({ artistes }: { artistes: string[] }) {
  const calme = useCalme();
  if (artistes.length < 6) return null;
  const moitie = Math.ceil(artistes.length / 2);
  const ligne = (l: string[]) => `${l.join("   ·   ")}   ·   `;
  return (
    <section aria-label="Tes artistes les plus écoutés" className="overflow-hidden border-y py-[26px]">
      <ScrollVelocity
        texts={[ligne(artistes.slice(0, moitie)), ligne(artistes.slice(moitie))]}
        velocity={calme ? 0 : 28}
        numCopies={4}
        pauseOnHover
        outlineAlternate
        className="font-heading text-[clamp(24px,3.4vw,42px)] leading-[1.35] font-bold whitespace-pre"
      />
    </section>
  );
}

function Stats({ s }: { s: StatsAccueil }) {
  const d = duree(s.debut, s.fin);
  const titre = `${majuscule(enLettres(d.nombre))} ${d.unite} d’écoute, ${s.topArtistes[0].nom} en tête`;
  return (
    <main>
      <header className="relative overflow-hidden">
        <Fond />
        <div className="conteneur relative grid items-center gap-[clamp(28px,5vw,72px)] py-[clamp(32px,5vw,70px)] md:grid-cols-2">
          <div className="grid gap-5">
            <div role="heading" aria-level={1} className="font-heading text-[clamp(31px,4.8vw,56px)] leading-[1.12] font-bold [overflow-wrap:anywhere]">
              <BlurText key={titre} text={titre} animateBy="words" delay={90} />
            </div>
            <p className="max-w-[52ch] text-[#d5cee8]">
              Chaque anneau est une année, chaque case un jour. Plus elle est claire, plus tu as écouté de musique.
            </p>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-[18px]">
              <Chiffre valeur={s.ecoutes} nom="écoutes" />
              <Chiffre valeur={heures(s.ms)} suffixe=" h" nom="de musique" />
              <Chiffre valeur={s.titres} nom="titres différents" />
              <Chiffre valeur={s.jours} nom="jours avec musique" />
            </dl>
          </div>
          <Disque parJour={s.parJour} origine={s.origine} debut={s.debut} fin={s.fin} centre={{ grand: `${d.nombre} ${d.unite}`, petit: "de musique" }} />
        </div>
      </header>
      <Bandeau artistes={s.topArtistes.map((a) => a.nom)} />
      <Courbe mois={s.mois} record={s.moisRecord} />
      <Annees annees={s.annees} />
      <ApercuRedecouverte />
      <Tops titres={s.topTitres} artistes={s.topArtistes} albums={s.topAlbums} />
    </main>
  );
}

export function PageAccueil() {
  const { accueil, plateformes, choixValide } = useEtat();
  if (!plateformes.length) return <Bienvenue />;
  if (!choixValide || !accueil?.ecoutes) {
    return (
      <main className="conteneur grid justify-items-start gap-6 py-20">
        <h1 className="text-[clamp(28px,3.8vw,46px)]">Plus qu’une étape</h1>
        <p className="max-w-[52ch] text-[#d5cee8]">Choisis les plateformes à garder pour découvrir tes stats.</p>
        <Link href="/plateformes" className={styleBouton()}>Choisir les plateformes</Link>
      </main>
    );
  }
  return <Stats s={accueil} />;
}
