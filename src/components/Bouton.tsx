import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Classes partagées par les boutons et les liens qui en ont l'apparence. */
export const styleBouton = (variante: "principal" | "discret" = "principal", className?: string) =>
  cn(
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-6 font-semibold transition-colors",
    "disabled:cursor-not-allowed disabled:border-border disabled:bg-card disabled:text-muted-foreground",
    variante === "principal"
      ? "border-primary bg-primary text-primary-foreground hover:bg-[#6a49f5]"
      : "border-border bg-card text-foreground hover:bg-accent",
    className,
  );

export function Bouton({
  variante,
  className,
  ...reste
}: ComponentProps<"button"> & { variante?: "principal" | "discret" }) {
  return <button type="button" className={styleBouton(variante, className)} {...reste} />;
}
