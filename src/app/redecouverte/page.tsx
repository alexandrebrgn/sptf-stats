import type { Metadata } from "next";
import { PageRedecouverte } from "@/features/redecouverte/PageRedecouverte";

export const metadata: Metadata = { title: "Redécouverte" };

export default function Page() {
  return <PageRedecouverte />;
}
