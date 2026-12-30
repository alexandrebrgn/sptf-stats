import { comptesConfigures } from "@/lib/supabase/configuration";

/** Nom provisoire : il reste à choisir. */
export const NOM_DU_SITE = "Stats d’écoute";

export const PAGES = [
  { href: "/", titre: "Accueil" },
  { href: "/plateformes", titre: "Plateformes" },
  { href: "/import", titre: "Import" },
  ...(comptesConfigures ? [{ href: "/compte", titre: "Compte" }] : []),
];
