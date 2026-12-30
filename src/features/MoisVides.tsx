import Link from "next/link";
import { pluriel } from "@/lib/format";
import type { StatMois } from "@/lib/stats/accueil";

/** Un mois est « vidé » par le filtre s'il perd plus de 75 % d'écoutes par ailleurs nombreuses. */
const vide = (m: StatMois) => m.toutes >= 30 && m.ecoutes < m.toutes * 0.25;

export function MoisVides({ mois }: { mois: StatMois[] }) {
  const vides = mois.filter(vide).length;
  if (!vides) return null;
  return (
    <p className="text-muted-foreground">
      {pluriel(vides, "mois est presque vide", "mois sont presque vides")} parce que tu écoutais surtout sur des plateformes décochées.{" "}
      <Link href="/plateformes" className="text-foreground underline">Changer les plateformes</Link>
    </p>
  );
}
