import type { Metadata } from "next";
import { PageGenres } from "@/features/genres/PageGenres";

export const metadata: Metadata = { title: "Genres" };

export default function Page() {
  return <PageGenres />;
}
