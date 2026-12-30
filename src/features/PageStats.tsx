"use client";

import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { styleBouton } from "@/components/Bouton";
import { useEtat } from "@/features/etat";
import { SansDonnees } from "./SansDonnees";

/** Rien à afficher tant que les fichiers et les plateformes ne sont pas choisis. */
export function PageStats({ children }: { children: ReactNode }) {
  const pret = useEtat((s) => s.choixValide && s.choix.length > 0);
  const vide = useEtat((s) => !s.plateformes.length);
  const enAttente = useEtat((s) => s.compte.etat === "inconnu");
  if (vide)
    return enAttente ? <main className="conteneur py-20"><Chargement /></main> : <SansDonnees />;
  if (!pret)
    return (
      <main className="conteneur grid justify-items-start gap-6 py-20">
        <h1 className="text-[clamp(28px,3.8vw,46px)]">Plus qu’une étape</h1>
        <p className="max-w-[52ch] text-[#d5cee8]">Choisis les plateformes à garder pour découvrir tes stats.</p>
        <Link href="/plateformes" className={styleBouton()}>Choisir les plateformes</Link>
      </main>
    );
  return (
    <main className="conteneur grid grid-cols-[minmax(0,1fr)] gap-10 py-10 md:py-14">
      <Suspense fallback={<Chargement />}>{children}</Suspense>
    </main>
  );
}

export const Chargement = () => <p role="status" className="text-muted-foreground">Calcul en cours…</p>;
export const Echec = () => <p role="alert">Le calcul n’a pas abouti. Actualise la page ou réessaie l’import.</p>;

export function Titre({ children, texte }: { children: ReactNode; texte?: ReactNode }) {
  return (
    <header className="grid gap-3">
      <h1 className="text-[clamp(28px,3.8vw,46px)]">{children}</h1>
      {texte && <p className="max-w-[62ch] text-[#d5cee8]">{texte}</p>}
    </header>
  );
}

/** Le filtre a vidé la période : le dire, plutôt qu'afficher un graphique vide. */
export function PeriodeVide({ ailleurs }: { ailleurs?: number }) {
  return (
    <div className="grid justify-items-start gap-4 rounded-xl border bg-card p-6">
      <p>
        {ailleurs
          ? "Aucune écoute ici sur les plateformes choisies, mais il y en a sur des plateformes décochées."
          : "Aucune écoute sur cette période."}
      </p>
      {ailleurs ? <Link href="/plateformes" className={styleBouton("discret")}>Changer les plateformes</Link> : null}
    </div>
  );
}
