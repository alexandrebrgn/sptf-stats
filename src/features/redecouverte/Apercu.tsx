"use client";

import Link from "next/link";
import { useState } from "react";
import { styleBouton } from "@/components/Bouton";
import { useCalcul } from "@/features/calcul";
import { useEtat } from "@/features/etat";
import { pluriel } from "@/lib/format";
import { Pile } from "./Pile";

/** Les premiers titres retrouvés, sur l'accueil. Rien ne s'affiche si la liste est vide. */
export function ApercuRedecouverte() {
  const { donnees } = useCalcul("redecouverte", { niveau: "equilibre" });
  const masques = useEtat((s) => s.preferences.masques);
  const [dessus, setDessus] = useState(0);
  const liste = (donnees?.disparus ?? []).filter((r) => !masques.includes(r.id));
  if (!liste.length) return null;
  const premiers = liste.slice(0, 6);
  return (
    <section className="conteneur grid items-center gap-10 py-[clamp(48px,7vw,96px)] md:grid-cols-2">
      <div className="grid justify-items-start gap-5">
        <h2 className="text-[clamp(23px,3vw,36px)]">Tu les écoutais en boucle, puis plus rien</h2>
        <p className="text-[#d5cee8]" aria-live="polite">Fais glisser la carte pour voir la suivante. Au-dessus : <strong className="text-foreground">{premiers[Math.min(dessus, premiers.length - 1)].nom}</strong></p>
        <Link href="/redecouverte" className={styleBouton("discret")}>Voir {pluriel(liste.length, "titre retrouvé", "titres retrouvés")}</Link>
      </div>
      <Pile liste={premiers} favori={false} depart={0} changer={setDessus} />
    </section>
  );
}
