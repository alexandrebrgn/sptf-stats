"use client";

import { useSearchParams } from "next/navigation";
import { useCallback } from "react";

type Changements = Record<string, string | null>;

/** Change l'adresse sans recharger la page. Une valeur nulle retire le paramètre. */
export function changerAdresse(changements: Changements, remplacer = false) {
  const url = new URL(location.href);
  for (const [k, v] of Object.entries(changements)) {
    if (v === null) url.searchParams.delete(k);
    else url.searchParams.set(k, v);
  }
  window.history[remplacer ? "replaceState" : "pushState"](null, "", url);
}

/** Les filtres vivent dans l'adresse : liens partageables, et retour arrière fonctionnel. */
export function useParametres() {
  const params = useSearchParams();
  const lire = useCallback((nom: string) => params.get(nom), [params]);
  return { lire, changer: changerAdresse };
}
