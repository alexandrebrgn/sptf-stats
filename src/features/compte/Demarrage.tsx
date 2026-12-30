"use client";

import { useEffect } from "react";
import { demarrer, suivreDeconnexion, suivreReglages } from "./session";

export function Demarrage() {
  useEffect(() => {
    // La page de retour reprend elle-même les stats mises de côté.
    if (location.pathname !== "/compte/retour") void demarrer();
    const arreter = suivreReglages();
    const abonnement = suivreDeconnexion();
    return () => {
      arreter();
      void abonnement.then((f) => f());
    };
  }, []);
  return null;
}
