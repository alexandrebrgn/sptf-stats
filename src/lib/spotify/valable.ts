import { REGLAGES } from "@/lib/reglages";
import type { Ecoute } from "./types";

export const estValable = (e: Pick<Ecoute, "ms" | "titre">) => e.ms >= REGLAGES.ecouteMinMs && e.titre !== null;
