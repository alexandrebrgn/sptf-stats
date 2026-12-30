import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { cle, url } from "./configuration";

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
  if (!url || !cle) throw new Error("Supabase n’est pas configuré");
  // La session est lue et échangée dans le navigateur : la page /compte/retour s'en charge.
  return (client ??= createClient(url, cle, { auth: { flowType: "pkce", detectSessionInUrl: false } }));
}
