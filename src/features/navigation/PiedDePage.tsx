"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { fuseauDuNavigateur, useEtat } from "@/features/etat";
import { comptesConfigures } from "@/lib/supabase/configuration";

const jamais = () => () => {};
let liste: string[] | null = null;
const lister = () => (liste ??= [...new Set([fuseauDuNavigateur(), "UTC", ...Intl.supportedValuesOf("timeZone")])].sort());

export function PiedDePage() {
  const { fuseau, changerFuseau } = useEtat();
  const nonEnregistre = useEtat((s) => s.nonEnregistre);
  const exemple = useEtat((s) => s.exemple);
  const connecte = useEtat((s) => s.compte.etat === "connecte");
  const enregistre = useEtat((s) => Boolean(s.profil?.fichier));
  const prevenirDepart = useEtat((s) => s.nonEnregistre && !s.enPartance);
  // Le serveur ne connaît pas le fuseau : la liste n'apparaît que dans le navigateur.
  const fuseaux = useSyncExternalStore(jamais, lister, () => null);

  useEffect(() => {
    if (!prevenirDepart) return;
    const prevenir = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", prevenir);
    return () => removeEventListener("beforeunload", prevenir);
  }, [prevenirDepart]);

  return (
    <footer className="mt-auto border-t text-[15px] text-muted-foreground">
      <div className="conteneur flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-5">
        <p>
          {exemple ? "Exemple : ces écoutes et ces artistes sont inventés." : nonEnregistre
            ? connecte ? "Ces écoutes ne sont pas encore enregistrées." : "Rien n’est enregistré : actualiser la page efface tout."
            : enregistre ? "Ton historique est enregistré dans ton compte." : "Tes fichiers restent dans ton navigateur."}{" "}
          {nonEnregistre && comptesConfigures && (
            <Link href="/compte" className="text-foreground underline">Enregistrer mes stats</Link>
          )}
        </p>
        <Link href="/confidentialite" className="underline hover:text-foreground">Confidentialité</Link>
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
