"use client";

import { useEffect, useSyncExternalStore } from "react";
import { fuseauDuNavigateur, useEtat } from "@/features/etat";

const jamais = () => () => {};
let liste: string[] | null = null;
const lister = () => (liste ??= [...new Set([fuseauDuNavigateur(), "UTC", ...Intl.supportedValuesOf("timeZone")])].sort());

export function PiedDePage() {
  const { fuseau, changerFuseau } = useEtat();
  const aDesDonnees = useEtat((s) => s.fichiers.length > 0);
  // Le serveur ne connaît pas le fuseau : la liste n'apparaît que dans le navigateur.
  const fuseaux = useSyncExternalStore(jamais, lister, () => null);

  useEffect(() => {
    if (!aDesDonnees) return;
    const prevenir = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", prevenir);
    return () => removeEventListener("beforeunload", prevenir);
  }, [aDesDonnees]);

  return (
    <footer className="mt-auto border-t text-[15px] text-muted-foreground">
      <div className="conteneur flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-5">
        <p>
          {aDesDonnees
            ? "Rien n’est enregistré : actualiser la page efface tout."
            : "Tes fichiers restent dans ton navigateur."}
        </p>
        {fuseaux && (
          <label className="flex min-w-0 items-center gap-3">
            Fuseau horaire
            <select
              value={fuseau ?? fuseauDuNavigateur()}
              onChange={(e) => void changerFuseau(e.target.value)}
              className="h-11 min-w-0 rounded-lg border bg-card px-3 text-foreground"
            >
              {fuseaux.map((f) => (
                <option key={f} value={f}>
                  {f.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </footer>
  );
}
