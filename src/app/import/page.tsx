import type { Metadata } from "next";
import { PageImport } from "@/features/import/PageImport";

export const metadata: Metadata = { title: "Import" };

export default function Page() {
  return <PageImport />;
}
