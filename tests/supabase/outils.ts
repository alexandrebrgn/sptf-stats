import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";

/** Clés du Supabase local, lues auprès de la CLI. Null s'il n'est pas démarré. */
export function supabaseLocal(): { url: string; publique: string; secrete: string } | null {
  try {
    const s = JSON.parse(execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
    // Garde-fou : ces tests créent et suppriment des comptes, jamais ailleurs qu'en local.
    if (new URL(s.API_URL).hostname !== "127.0.0.1") return null;
    return { url: s.API_URL, publique: s.PUBLISHABLE_KEY ?? s.ANON_KEY, secrete: s.SECRET_KEY ?? s.SERVICE_ROLE_KEY };
  } catch {
    return null;
  }
}

export type Local = NonNullable<ReturnType<typeof supabaseLocal>>;
const sansSession = { auth: { persistSession: false, autoRefreshToken: false } };
export const administrateur = (l: Local) => createClient(l.url, l.secrete, sansSession);
export const visiteur = (l: Local) => createClient(l.url, l.publique, sansSession);

export async function creerCompte(l: Local, avecProfil = true) {
  const email = `test-${crypto.randomUUID()}@example.com`;
  const password = crypto.randomUUID();
  const { data, error } = await administrateur(l).auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const client = visiteur(l);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  if (avecProfil) {
    const { data: ok, error: e } = await client.rpc("ouvrir_profil");
    if (e || !ok) throw e ?? new Error("Pas de place");
  }
  return { id: data.user.id, client, session: session.data.session };
}
