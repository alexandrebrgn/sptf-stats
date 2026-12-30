"use client";

import { changerAdresse } from "@/features/parametres";
import type { Genre, Ligne } from "@/lib/stats/classement";
import { referenceDe } from "@/lib/stats/fiche";
import { cn } from "@/lib/utils";

export const ouvrirFiche = (genre: Genre, reference: string) => changerAdresse({ fiche: `${genre}:${reference}` });

/** Un nom cliquable, partout où un titre, un artiste ou un album apparaît. */
export function LienFiche({ genre, ligne, className }: { genre: Genre; ligne: Ligne; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => ouvrirFiche(genre, referenceDe(genre, ligne))}
      className={cn("text-left font-semibold underline-offset-4 [overflow-wrap:anywhere] hover:underline", className)}
    >
      {ligne.nom}
    </button>
  );
}
