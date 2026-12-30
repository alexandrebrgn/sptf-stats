import type { Metadata, Viewport } from "next";
import { Figtree, Noto_Sans_JP, Noto_Sans_KR, Noto_Sans_SC, Unbounded } from "next/font/google";
import { Suspense } from "react";
import { Demarrage } from "@/features/compte/Demarrage";
import { BandeauExemple } from "@/features/exemple/Exemple";
import { EtatSauvegarde } from "@/features/compte/EtatSauvegarde";
import { FenetreFiche } from "@/features/fiche/FenetreFiche";
import { Navigation } from "@/features/navigation/Navigation";
import { PiedDePage } from "@/features/navigation/PiedDePage";
import { NOM_DU_SITE } from "@/lib/site";
import "./globals.css";

const unbounded = Unbounded({ variable: "--font-unbounded", subsets: ["latin", "latin-ext"] });
const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin", "latin-ext"] });
// Polices de secours pour les titres japonais, chinois et coréens : chargées seulement si besoin.
const jp = Noto_Sans_JP({ variable: "--font-jp", preload: false, adjustFontFallback: false });
const sc = Noto_Sans_SC({ variable: "--font-sc", preload: false, adjustFontFallback: false });
const kr = Noto_Sans_KR({ variable: "--font-kr", preload: false, adjustFontFallback: false });

export const metadata: Metadata = {
  title: { default: NOM_DU_SITE, template: `%s · ${NOM_DU_SITE}` },
  description: "Transforme ton historique d’écoute en statistiques, directement dans ton navigateur.",
};

export const viewport: Viewport = { themeColor: "#15121f", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  const polices = [unbounded, figtree, jp, sc, kr].map((p) => p.variable).join(" ");
  return (
    <html lang="fr" className={`${polices} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <Suspense fallback={<div className="h-14 border-b" />}>
          <Navigation />
        </Suspense>
        <Demarrage />
        <EtatSauvegarde />
        <BandeauExemple />
        {children}
        <Suspense>
          <FenetreFiche />
        </Suspense>
        <PiedDePage />
      </body>
    </html>
  );
}
