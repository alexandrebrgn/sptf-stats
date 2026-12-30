"use client";

import { useRouter } from "next/navigation";
import { Bouton } from "@/components/Bouton";
import SpringCheck from "@/components/ui/SpringCheck";
import { useEtat } from "@/features/etat";
import { SansDonnees } from "@/features/SansDonnees";
import { heures, n, nomMois, pluriel } from "@/lib/format";
import { AIDE_PLATEFORME } from "@/lib/spotify/plateformes";

export function PagePlateformes() {
  const router = useRouter();
  const { plateformes, choix, choixValide, nouvelles, basculer, validerChoix } = useEtat();
  if (!plateformes.length) return <SansDonnees />;
  const gardees = plateformes.filter((p) => choix.includes(p.nom));
  const somme = (l: typeof plateformes, k: "ecoutes" | "ms") => l.reduce((s, p) => s + p[k], 0);
  const total = somme(plateformes, "ecoutes");
  const ecoutes = somme(gardees, "ecoutes");
  return (
    <main className="conteneur grid items-start gap-10 py-10 md:grid-cols-2 md:gap-20 md:py-16">
      <div className="grid gap-6 max-md:contents">
        <h1 className="text-[clamp(28px,3.8vw,46px)]">Quelles écoutes veux-tu garder ?</h1>
        <p className="max-w-[52ch] text-[#d5cee8] max-md:-mt-5">
          Décoche les appareils à exclure, par exemple une enceinte partagée. Rien n’est supprimé : tu peux changer d’avis à tout moment.
        </p>
        <div aria-live="polite" className="max-md:order-2">
          <b className="block font-heading text-[clamp(38px,5.4vw,66px)] leading-tight text-highlight tabular-nums">{n(ecoutes)}</b>
          <span>
            écoutes gardées sur {n(total)}, soit {n(heures(somme(gardees, "ms")))} h de musique
          </span>
        </div>
        <Bouton
          disabled={!gardees.length}
          className="min-h-14 text-lg max-md:order-3 md:justify-self-start"
          onClick={() => {
            validerChoix();
            router.push("/");
          }}
        >
          {!gardees.length ? "Garde au moins une plateforme" : choixValide ? "Retour à mes stats" : "Découvrir mes stats"}
        </Bouton>
      </div>
      <ul className="grid max-md:order-1">
        {plateformes.map((p) => {
          const garde = choix.includes(p.nom);
          return (
            <li key={p.nom} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b py-4">
              <SpringCheck
                checked={garde}
                onChange={(v) => basculer(p.nom, v)}
                strike="none"
                doneOpacity={1}
                color="#F4F1FF"
                fillColor="#7C5CFF"
                checkColor="#ffffff"
                boxSize={30}
                fontSize={21}
                label={p.nom}
                ariaLabel={`${p.nom}, ${pluriel(p.ecoutes, "écoute")}`}
              />
              <b className={`text-xl tabular-nums transition-opacity ${garde ? "" : "opacity-50"}`}>{n(p.ecoutes)}</b>
              {nouvelles.includes(p.nom) && !choixValide && (
                <p className="col-span-2 pl-[42px] text-[15px] font-semibold text-highlight">Nouvelle depuis ton dernier import</p>
              )}
              <p className="col-span-2 pl-[42px] text-[15px] text-muted-foreground">
                {AIDE_PLATEFORME[p.nom] ?? "Appareil non reconnu, nom donné par Spotify"}.{" "}
                {p.debut === p.fin ? `En ${nomMois(p.debut)}` : `De ${nomMois(p.debut)} à ${nomMois(p.fin)}`}.
              </p>
              <span className={`col-span-2 ml-[42px] mt-2 transition-opacity ${garde ? "" : "opacity-35"}`}>
                <i className="block h-[9px] rounded-r bg-primary" style={{ width: `${Math.max(0.6, (p.ecoutes / total) * 100)}%` }} />
              </span>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
