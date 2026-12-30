"use client";

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { n } from "@/lib/format";

export type Trace = { cle: string; nom: string; couleur: string; valeurs: number[] };

export function Courbes({ periodes, traces, etiquette, titre }: {
  periodes: string[];
  traces: Trace[];
  etiquette: (periode: string) => string;
  titre: string;
}) {
  const config: ChartConfig = Object.fromEntries(traces.map((t) => [t.cle, { label: t.nom, color: t.couleur }]));
  const donnees = periodes.map((periode, i) => ({ periode, ...Object.fromEntries(traces.map((t) => [t.cle, t.valeurs[i]])) }));
  return (
    <figure aria-label={titre}>
      <ChartContainer config={config} className="aspect-auto h-[300px] w-full text-[13px]">
        <LineChart data={donnees} margin={{ left: 0, right: 8, top: 8 }} accessibilityLayer>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="periode" tickLine={false} axisLine={false} minTickGap={28} tickFormatter={etiquette} />
          <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={n} allowDecimals={false} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={(p) => etiquette(String(p))} />} />
          {traces.map((t) => (
            <Line key={t.cle} dataKey={t.cle} name={t.nom} type="linear" stroke={`var(--color-${t.cle})`} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          ))}
        </LineChart>
      </ChartContainer>
    </figure>
  );
}
