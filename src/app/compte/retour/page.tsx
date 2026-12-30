import type { Metadata } from "next";
import { Retour } from "@/features/compte/Retour";

export const metadata: Metadata = { title: "Connexion", robots: { index: false } };

export default function Page() {
  return <Retour />;
}
