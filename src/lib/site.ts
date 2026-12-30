import { comptesConfigures } from "@/lib/supabase/configuration";

/** Nom provisoire : il reste à choisir. */
export const NOM_DU_SITE = "Stats d’écoute";

export const PAGES = [
  { href: "/", titre: "Accueil" },
  { href: "/titres", titre: "Titres" },
  { href: "/artistes", titre: "Artistes" },
  { href: "/albums", titre: "Albums" },
  { href: "/evolution", titre: "Évolution" },
  { href: "/redecouverte", titre: "Redécouverte" },
  { href: "/genres", titre: "Genres" },
  { href: "/moments", titre: "Moments" },
  { href: "/plateformes", titre: "Plateformes" },
  { href: "/import", titre: "Import" },
  ...(comptesConfigures ? [{ href: "/compte", titre: "Compte" }] : []),
];
