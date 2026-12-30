import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

const CHAMP = "min-h-11 w-full rounded-lg border bg-card px-3 text-foreground";

export function Choix({ nom, children, className, ...reste }: ComponentProps<"select"> & { nom: string }) {
  return (
    <label className={cn("grid gap-1 text-[15px] text-muted-foreground", className)}>
      {nom}
      <select className={CHAMP} {...reste}>{children}</select>
    </label>
  );
}

export function Texte({ nom, className, ...reste }: ComponentProps<"input"> & { nom: string }) {
  return (
    <label className={cn("grid gap-1 text-[15px] text-muted-foreground", className)}>
      {nom}
      <input className={CHAMP} {...reste} />
    </label>
  );
}

/** Quelques options exclusives, côte à côte. */
export function Segments<T extends string>({ nom, valeur, options, changer }: {
  nom: string;
  valeur: T;
  options: readonly (readonly [T, ReactNode])[];
  changer: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={nom} className="flex flex-wrap gap-1 rounded-xl border bg-card p-1">
      {options.map(([v, texte]) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === valeur}
          onClick={() => changer(v)}
          className="min-h-10 rounded-lg px-4 font-semibold text-muted-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        >
          {texte}
        </button>
      ))}
    </div>
  );
}
