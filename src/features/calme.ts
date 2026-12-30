"use client";

import { useSyncExternalStore } from "react";

function useMedia(requete: string) {
  return useSyncExternalStore(
    (prevenir) => {
      const m = matchMedia(requete);
      m.addEventListener("change", prevenir);
      return () => m.removeEventListener("change", prevenir);
    },
    () => matchMedia(requete).matches,
    () => false,
  );
}

/** Vrai si la personne demande moins d'animations. */
export const useCalme = () => useMedia("(prefers-reduced-motion: reduce)");
export const usePetitEcran = () => useMedia("(max-width: 767px)");
