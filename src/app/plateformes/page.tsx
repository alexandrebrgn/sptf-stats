import type { Metadata } from "next";
import { PagePlateformes } from "@/features/plateformes/PagePlateformes";

export const metadata: Metadata = { title: "Plateformes" };

export default function Page() {
  return <PagePlateformes />;
}
