"use client";

import { Bouton } from "@/components/Bouton";
import { useEtat } from "@/features/etat";
import { enregistrer } from "./session";

/** Petite ligne sous le menu : l'enregistrement continue pendant qu'on regarde ses stats. */
export function EtatSauvegarde() {
  const { sauvegarde, messageSauvegarde } = useEtat();
  if (sauvegarde === "aucune") return null;
  if (sauvegarde !== "echec")
    return (
      <p role="status" className="conteneur border-b py-2 text-[15px] text-muted-foreground">
        {sauvegarde === "en-cours" ? "Enregistrement dans ton compte…" : "Ton historique est enregistré."}
      </p>
    );
  return (
    <div role="alert" className="border-b bg-card">
      <div className="conteneur flex flex-wrap items-center gap-4 py-3">
        <p>Tes stats n’ont pas été enregistrées : {messageSauvegarde}. Rien n’a été perdu.</p>
        <Bouton variante="discret" className="min-h-11" onClick={() => void enregistrer()}>Réessayer</Bouton>
      </div>
    </div>
  );
}
