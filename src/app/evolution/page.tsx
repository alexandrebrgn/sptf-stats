import type { Metadata } from "next";
import { PageEvolution } from "@/features/evolution/PageEvolution";

export const metadata: Metadata = { title: "Évolution" };

export default function Page() {
  return <PageEvolution />;
}
