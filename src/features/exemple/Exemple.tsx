"use client";

import { useState } from "react";
import { Bouton } from "@/components/Bouton";
import { useEtat } from "@/features/etat";

export function VoirExemple() {
  const montrer = useEtat((s) => s.montrerExemple);
  const [enCours, setEnCours] = useState(false);
  return (
    <Bouton variante="discret" className="min-h-14 text-lg" disabled={enCours} onClick={() => { setEnCours(true); void montrer().finally(() => setEnCours(false)); }}>
      {enCours ? "Préparation…" : "Voir un exemple"}
    </Bouton>
  );
}

export function BandeauExemple() {
  const { exemple, quitterExemple } = useEtat();
  if (!exemple) return null;
  return (
    <div role="status" className="border-b bg-card">
      <div className="conteneur flex flex-wrap items-center justify-between gap-3 py-2">
        <p>Tu regardes un exemple : tout est inventé.</p>
        <Bouton variante="discret" className="min-h-11" onClick={() => void quitterExemple()}>Quitter l’exemple</Bouton>
      </div>
    </div>
  );
}
