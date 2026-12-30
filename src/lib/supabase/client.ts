import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const cle = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Sans ces deux variables, le site fonctionne en mode invité uniquement. */
export const comptesConfigures = Boolean(url && cle);

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
  if (!url || !cle) throw new Error("Supabase n’est pas configuré");
  // La session est lue et échangée dans le navigateur : la page /compte/retour s'en charge.
  return (client ??= createClient(url, cle, { auth: { flowType: "pkce", detectSessionInUrl: false } }));
}
