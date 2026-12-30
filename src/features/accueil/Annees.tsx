"use client";

import TiltedCard, { TiltedCardLayer } from "@/components/ui/TiltedCard";
import { useCalme } from "@/features/calme";
import { pluriel } from "@/lib/format";
import type { StatAnnee } from "@/lib/stats/accueil";

const COULEURS = [["#7C5CFF", "#fff"], ["#FFB347", "#15121F"], ["#2B6CB8", "#fff"], ["#B93A78", "#fff"], ["#F4F1FF", "#15121F"]];

function Carte({ a, i }: { a: StatAnnee; i: number }) {
  const calme = useCalme();
  const [fond, encre] = COULEURS[i % COULEURS.length];
  return (
    <TiltedCard
      containerHeight="330px" containerWidth="100%" imageWidth="100%" imageHeight="320px"
      rotateAmplitude={calme ? 0 : 13} scaleOnHover={1.04} showTooltip={false} glare={0.35} radius={20}
      intro={!calme} introDelay={i * 0.08} altText={String(a.annee)}
    >
      <div className="absolute inset-0 overflow-hidden text-[15px]" style={{ background: fond, color: encre }}>
        <svg viewBox="0 0 200 200" aria-hidden="true" className="absolute -top-[30px] -right-[90px] w-[230px]">
          {[96, 82, 68, 54, 40].map((r) => (
            <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="currentColor" strokeWidth="5" opacity=".22" />
          ))}
          <circle cx="100" cy="100" r="22" fill="currentColor" opacity=".3" />
        </svg>
        <TiltedCardLayer depth={26} className="absolute inset-0 p-4 md:p-[22px]">
          <h3 className="text-[34px] leading-none">{a.annee}</h3>
        </TiltedCardLayer>
        <TiltedCardLayer depth={14} className="absolute inset-0 flex flex-col justify-end gap-2 p-4 md:p-[22px]">
          {a.titre && a.artiste ? (
            <>
              <p>
                <strong className="line-clamp-4 text-base leading-tight [overflow-wrap:anywhere] md:text-lg">{a.titre.nom}</strong>
                {a.titre.artiste}, {pluriel(a.titre.ecoutes, "écoute")}
              </p>
              <p className="line-clamp-2">Artiste n° 1 : {a.artiste.nom}</p>
            </>
          ) : (
            <p>Aucune écoute sur les plateformes choisies</p>
          )}
        </TiltedCardLayer>
      </div>
    </TiltedCard>
  );
}

export function Annees({ annees }: { annees: StatAnnee[] }) {
  return (
    <section className="conteneur grid gap-6 pb-[clamp(48px,7vw,96px)]">
      <h2 className="text-[clamp(23px,3vw,36px)]">Ton titre n° 1, année par année</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fit,minmax(160px,1fr))] md:gap-[18px]">
        {annees.map((a, i) => (
          <Carte key={a.annee} a={a} i={i} />
        ))}
      </div>
    </section>
  );
}
