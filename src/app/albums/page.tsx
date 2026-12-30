import type { Metadata } from "next";
import { PageTop } from "@/features/tops/PageTop";

export const metadata: Metadata = { title: "Albums" };

export default function Page() {
  return <PageTop genre="album" />;
}
