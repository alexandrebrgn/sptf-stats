"use client";

import Link from "next/link";
import ActivityRibbon from "@/components/ui/ActivityRibbon";
import { usePetitEcran } from "@/features/calme";
import { majuscule, moisCourt, n, nomMois, pluriel } from "@/lib/format";
import type { StatMois } from "@/lib/stats/accueil";

/** Un mois est « vidé » par le filtre s'il perd plus de 75 % d'écoutes par ailleurs nombreuses. */
const vide = (m: StatMois) => m.toutes >= 30 && m.ecoutes < m.toutes * 0.25;

export function Courbe({ mois, record }: { mois: StatMois[]; record: number }) {
  const petit = usePetitEcran();
  const vides = mois.filter(vide);
  const incomplets = mois.filter((m) => m.incomplet);
  return (
    <section className="conteneur grid gap-6 py-[clamp(48px,7vw,96px)]">
      <div className="grid gap-3">
        <h2 className="text-[clamp(23px,3vw,36px)]">{majuscule(nomMois(mois[record].mois))}, ton mois record</h2>
        <p className="max-w-[60ch] text-[#d5cee8]">Tes écoutes mois par mois. Fais glisser le curseur sur la courbe.</p>
      </div>
      <ActivityRibbon
        key={`${record}-${mois[record].ecoutes}`}
        data={mois.map((m) => ({ label: petit ? moisCourt(m.mois) : nomMois(m.mois), value: m.ecoutes }))}
        label="Écoutes par mois"
        unit="écoutes"
        defaultIndex={record}
        formatValue={n}
        color="#A693FF"
        height={petit ? 170 : 250}
        showDelta={false}
        showGrid={false}
        className="ruban"
      />
      <div className="grid gap-2 text-muted-foreground">
        {incomplets.length > 0 && (
          <p>{majuscule(incomplets.map((m) => nomMois(m.mois)).join(" et "))} {incomplets.length > 1 ? "sont incomplets" : "est incomplet"} dans tes fichiers.</p>
        )}
        {vides.length > 0 && (
          <p>
            {pluriel(vides.length, "mois est presque vide", "mois sont presque vides")} parce que tu écoutais surtout sur des plateformes décochées.{" "}
            <Link href="/plateformes" className="text-foreground underline">Changer les plateformes</Link>
          </p>
        )}
      </div>
    </section>
  );
}
