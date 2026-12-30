import type { Metadata } from "next";
import { PageMoments } from "@/features/moments/PageMoments";

export const metadata: Metadata = { title: "Moments" };

export default function Page() {
  return <PageMoments />;
}
