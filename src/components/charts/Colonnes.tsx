"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { usePetitEcran } from "@/features/calme";
import { n } from "@/lib/format";

export type Couche = { cle: string; nom: string; couleur: string };

/** Colonnes par période. Plusieurs couches s'empilent. */
export function Colonnes({ donnees, couches, etiquette, titre, hauteur = 260, format = n }: {
  donnees: Record<string, string | number>[];
  couches: Couche[];
  etiquette: (periode: string) => string;
  titre: string;
  hauteur?: number;
  format?: (x: number) => string;
}) {
  const config: ChartConfig = Object.fromEntries(couches.map((c) => [c.cle, { label: c.nom, color: c.couleur }]));
  // Sur téléphone, les colonnes sont trop fines pour un trait de séparation.
  const petit = usePetitEcran();
  const separer = couches.length > 1 && !petit;
  return (
    <figure aria-label={titre}>
      <ChartContainer config={config} className="aspect-auto w-full text-[13px]" style={{ height: hauteur }}>
        <BarChart data={donnees} margin={{ left: 0, right: 0, top: 8 }} barCategoryGap={2} accessibilityLayer>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="periode" tickLine={false} axisLine={false} minTickGap={24} tickFormatter={etiquette} />
          <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={format} allowDecimals={false} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={(p) => etiquette(String(p))} />} />
          {couches.length > 1 && <ChartLegend content={<ChartLegendContent />} />}
          {couches.map((c, i) => (
            <Bar
              key={c.cle}
              dataKey={c.cle}
              name={c.nom}
              stackId="tout"
              fill={`var(--color-${c.cle})`}
              stroke="var(--background)"
              strokeWidth={separer ? 1 : 0}
              radius={i === couches.length - 1 ? [4, 4, 0, 0] : 0}
              maxBarSize={48}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ChartContainer>
    </figure>
  );
}
