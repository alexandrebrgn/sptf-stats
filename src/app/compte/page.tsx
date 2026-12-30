import type { Metadata } from "next";
import { PageCompte } from "@/features/compte/PageCompte";

export const metadata: Metadata = { title: "Compte" };

export default function Page() {
  return <PageCompte />;
}
