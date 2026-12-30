"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { styleBouton } from "@/components/Bouton";
import { n, pluriel } from "@/lib/format";
import type { Bilan } from "@/lib/spotify/controle";

const LIGNES = [
  ["doublons", "la même écoute enregistrée deux fois"],
  ["courtes", "passages de moins de 30 secondes"],
  ["sansTitre", "podcasts et lignes sans titre"],
  ["invalides", "lignes illisibles"],
] as const;

export function BilanImport({ bilan }: { bilan: Bilan }) {
  const titre = useRef<HTMLHeadingElement>(null);
  useEffect(() => titre.current?.focus(), []);
  return (
    <section className="grid gap-6">
      <div className="grid gap-2">
        <h2 ref={titre} tabIndex={-1} className="text-2xl outline-none md:text-3xl">
          {pluriel(bilan.retenues, "écoute prête", "écoutes prêtes")}
        </h2>
        <p className="text-muted-foreground">
          J’ai lu {pluriel(bilan.lues, "ligne")}. Voici ce qui n’est pas compté :
        </p>
      </div>
      <dl className="grid max-w-xl">
        {LIGNES.filter(([k]) => bilan[k]).map(([k, texte]) => (
          <div key={k} className="flex items-baseline justify-between gap-6 border-b py-3">
            <dt className="text-muted-foreground">{texte}</dt>
            <dd className="font-semibold tabular-nums">{n(bilan[k])}</dd>
          </div>
        ))}
      </dl>
      <details className="rounded-xl border bg-card">
        <summary className="cursor-pointer px-5 py-4 font-semibold">Détail par fichier</summary>
        <div className="overflow-x-auto px-5 pb-5">
          <table className="w-full min-w-[640px] text-right text-[15px] tabular-nums">
            <thead className="text-muted-foreground">
              <tr className="[&>th]:py-2 [&>th]:pl-4 [&>th]:font-medium">
                <th className="!pl-0 text-left">Fichier</th><th>Lues</th><th>En double</th><th>Courtes</th><th>Sans titre</th><th>Illisibles</th><th>Écoutes</th>
              </tr>
            </thead>
            <tbody>
              {bilan.fichiers.map((f, i) => (
                <tr key={i} className="border-t [&>td]:py-2 [&>td]:pl-4">
                  <td className="!pl-0 text-left [overflow-wrap:anywhere]">{f.nom}</td>
                  <td>{n(f.lues)}</td><td>{n(f.doublons)}</td><td>{n(f.courtes)}</td><td>{n(f.sansTitre)}</td><td>{n(f.invalides)}</td><td>{n(f.retenues)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      {bilan.retenues ? (
        <Link href="/plateformes" className={styleBouton("principal", "justify-self-start")}>Choisir les plateformes</Link>
      ) : (
        <p>Aucune écoute de plus de 30 secondes dans ces fichiers : il n’y a rien à analyser.</p>
      )}
    </section>
  );
}
