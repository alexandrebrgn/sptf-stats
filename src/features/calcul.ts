"use client";

import { useEffect, useState } from "react";
import { fuseauDuNavigateur, useEtat } from "@/features/etat";
import { demander } from "@/workers/client";
import type { Action, Demandes, Filtre } from "@/workers/protocole";

type Calcul = { [A in Action]: Demandes[A]["entree"] extends Filtre ? A : never }[Action];
type Resultat<T> = { cle: string; donnees: T | undefined; erreur: boolean };

/**
 * Calcul d'une page dans le worker, refait quand les plateformes, le fuseau ou l'historique changent.
 * L'ancien résultat reste affiché pendant le nouveau calcul.
 */
export function useCalcul<A extends Calcul>(action: A, entree: Omit<Demandes[A]["entree"], keyof Filtre>) {
  const { choix, fuseau, plateformes } = useEtat();
  const [resultat, setResultat] = useState<Resultat<Demandes[A]["sortie"]>>({ cle: "", donnees: undefined, erreur: false });
  const cle = JSON.stringify({ ...entree, plateformes: choix, fuseau: fuseau ?? fuseauDuNavigateur() });
  useEffect(() => {
    if (!plateformes.length) return;
    let perime = false;
    demander(action, JSON.parse(cle)).then(
      (donnees) => !perime && setResultat({ cle, donnees, erreur: false }),
      () => !perime && setResultat({ cle, donnees: undefined, erreur: true }),
    );
    return () => {
      perime = true;
    };
  }, [action, cle, plateformes]);
  return { donnees: resultat.donnees, erreur: resultat.erreur, enCours: resultat.cle !== cle };
}
